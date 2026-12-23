import React, { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';

interface AvatarPickerProps {
  name: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
}

const SIZE_CLASSES = {
  sm: 'w-10 h-10 text-xs',
  md: 'w-14 h-14 text-sm',
  lg: 'w-20 h-20 text-lg',
};

export function getInitials(name: string): string {
  const parts = String(name || 'J').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'J';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export async function compressAvatarFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Lecture de la photo impossible.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format d’image non pris en charge.'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  const maxDim = 220;
  canvas.width = maxDim;
  canvas.height = maxDim;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Traitement image indisponible.');

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, maxDim, maxDim);

  const out = canvas.toDataURL('image/jpeg', 0.8);
  if (out.length > 120000) {
    return canvas.toDataURL('image/jpeg', 0.6);
  }
  return out;
}

export const PlayerAvatar: React.FC<{
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  className?: string;
}> = ({ name, src, size = 'sm', online, className = '' }) => {
  const dim =
    size === 'xs'
      ? 'w-7 h-7 text-[10px]'
      : size === 'sm'
        ? 'w-9 h-9 text-xs'
        : size === 'md'
          ? 'w-12 h-12 text-sm'
          : 'w-16 h-16 text-lg';
  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src ? (
        <img
          src={src}
          alt={name}
          className={`${dim} rounded-full object-cover border border-[#E6DFD5] bg-[#F2ECE3]`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${dim} rounded-full border border-[#E6DFD5] bg-[#EFE6DC] text-[#7C223D] font-serif font-semibold flex items-center justify-center`}
        >
          {getInitials(name)}
        </div>
      )}
      {online !== undefined && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
            online ? 'bg-[#2E5A46]' : 'bg-[#C7BFB5]'
          }`}
        />
      )}
    </div>
  );
};

export const AvatarPicker: React.FC<AvatarPickerProps> = ({
  name,
  value,
  onChange,
  size = 'md',
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErr('Choisissez une image JPG, PNG ou WebP.');
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const compressed = await compressAvatarFile(file);
      onChange(compressed);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Erreur photo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex items-center ${compact ? 'gap-3' : 'gap-4'}`}>
      <div className="relative shrink-0">
        {value ? (
          <img
            src={value}
            alt={name || 'Photo de profil'}
            className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-[#E6DFD5] bg-[#FAF8F5]`}
          />
        ) : (
          <div
            className={`${SIZE_CLASSES[size]} rounded-full border border-[#E6DFD5] bg-[#EFE6DC] text-[#7C223D] font-serif font-semibold flex items-center justify-center`}
          >
            {getInitials(name)}
          </div>
        )}
      </div>
      <div className="space-y-1.5 min-w-0">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFile}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border border-[#E6DFD5] bg-white text-xs font-medium text-[#1E1821] hover:border-[#7C223D] disabled:opacity-50"
          >
            <Camera className="w-3.5 h-3.5 text-[#7C223D]" aria-hidden="true" />
            <span>{busy ? 'Traitement…' : value ? 'Changer la photo' : 'Ajouter une photo'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label="Supprimer la photo de profil"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-xl border border-[#E6DFD5] bg-white text-xs text-[#8E1C2E] hover:bg-[#FDF2F2]"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {!compact && <span>Retirer</span>}
            </button>
          )}
        </div>
        {err ? (
          <p className="text-[11px] text-[#8E1C2E]">{err}</p>
        ) : (
          !compact && (
            <p className="text-[11px] text-[#6A5F69]">
              Redimensionnée automatiquement sur votre appareil (JPG/PNG/WebP).
            </p>
          )
        )}
      </div>
    </div>
  );
};
