'use client';

import { useEffect, useState, type ReactNode } from 'react';

export function Upload({ name, label, current }: { name: string; label: string; current?: ReactNode }) {
  const [preview, setPreview] = useState('');
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return (
    <div className="work-upload">
      {preview ? <img src={preview} alt="Selected image" /> : current}
      <label>{label}
        <input type="file" name={name} accept="image/jpeg,image/png,image/webp" required={!current}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            setPreview(file && /^(image\/(jpeg|png|webp))$/.test(file.type) ? URL.createObjectURL(file) : '');
          }} />
      </label>
    </div>
  );
}
