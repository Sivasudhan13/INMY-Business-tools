/**
 * Aggressive client-side image compressor using HTML5 Canvas + WebP encoding.
 * Shrinks multi-megabyte photos down to ~15-45 KB before uploading to backend.
 */

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressImage(
  file,
  { maxDimension = 640, targetMaxKB = 45, initialQuality = 0.65, minQuality = 0.25 } = {}
) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    return {
      file,
      originalSize: file?.size || 0,
      compressedSize: file?.size || 0,
      savingsPercent: 0,
    };
  }

  const originalSize = file.size;
  const targetBytes = targetMaxKB * 1024;
  const img = await loadImage(file);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let mimeType = 'image/webp';

  async function renderAndEncode(w, h, q, mime) {
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvasToBlob(canvas, mime, q);
  }

  // Test WebP support
  let bestBlob = await renderAndEncode(width, height, initialQuality, 'image/webp');
  if (!bestBlob || bestBlob.type !== 'image/webp') {
    mimeType = 'image/jpeg';
    bestBlob = await renderAndEncode(width, height, initialQuality, mimeType);
  }

  // Iteratively step down quality if still larger than targetBytes
  const qualities = [0.5, 0.38, minQuality];
  for (const q of qualities) {
    if (!bestBlob || bestBlob.size <= targetBytes) break;
    const candidate = await canvasToBlob(canvas, mimeType, q);
    if (candidate && candidate.size < bestBlob.size) {
      bestBlob = candidate;
    }
  }

  // If still larger than targetBytes, scale down dimensions and re-encode
  let scalePasses = 0;
  while (bestBlob && bestBlob.size > targetBytes && scalePasses < 2 && width > 200 && height > 200) {
    scalePasses += 1;
    width = Math.round(width * 0.72);
    height = Math.round(height * 0.72);
    const candidate = await renderAndEncode(width, height, 0.42, mimeType);
    if (candidate && candidate.size < bestBlob.size) {
      bestBlob = candidate;
    }
  }

  if (!bestBlob || bestBlob.size >= originalSize) {
    return {
      file,
      originalSize,
      compressedSize: originalSize,
      savingsPercent: 0,
    };
  }

  const ext = mimeType === 'image/webp' ? '.webp' : '.jpg';
  const baseName = (file.name || 'image').replace(/\.[^/.]+$/, '');
  const compressedFile = new File([bestBlob], `${baseName}${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });

  const savingsPercent = Math.max(0, Math.round(((originalSize - compressedFile.size) / originalSize) * 100));

  return {
    file: compressedFile,
    originalSize,
    compressedSize: compressedFile.size,
    savingsPercent,
  };
}
