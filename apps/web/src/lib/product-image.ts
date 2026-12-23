export const PRODUCT_IMAGE_MAX = 5;
export const PRODUCT_IMAGE_MAX_BYTES = 2_000_000;
export const PRODUCT_IMAGE_MAX_EDGE = 2400;
export const PRODUCT_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/*';
export const PRODUCT_VIDEO_MAX_BYTES = 20_000_000;
export const PRODUCT_VIDEO_ACCEPT = 'video/mp4';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

export function isProductImageFile(file: File) {
  const type = file.type.toLowerCase();
  if (type === 'image/gif' || type === 'image/svg+xml' || /\.gif$/i.test(file.name) || /\.svg$/i.test(file.name)) {
    return false;
  }
  if (ALLOWED_TYPES.has(type)) return true;
  if (!type && /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) return true;
  return type.startsWith('image/');
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('Could not prepare this photo.'));
      else resolve(blob);
    }, type, quality);
  });
}

async function decodeImage(file: File) {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return await createImageBitmap(image);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function fitSize(width: number, height: number, maxEdge: number) {
  const edge = Math.max(width, height);
  if (edge <= maxEdge) return { width, height };
  const scale = maxEdge / edge;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function drawBitmap(bitmap: ImageBitmap, width: number, height: number, fill?: string) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare this photo.');
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

async function encodeUnderLimit(canvas: HTMLCanvasElement, preferPng: boolean) {
  if (preferPng) {
    const png = await canvasToBlob(canvas, 'image/png');
    if (png.size <= PRODUCT_IMAGE_MAX_BYTES) return png;
  }
  let quality = 0.86;
  let blob = await canvasToBlob(canvas, 'image/jpeg', quality);
  while (blob.size > PRODUCT_IMAGE_MAX_BYTES && quality > 0.5) {
    quality -= 0.08;
    blob = await canvasToBlob(canvas, 'image/jpeg', quality);
  }
  return blob;
}

export async function prepareProductImage(file: File): Promise<File> {
  if (!isProductImageFile(file)) {
    throw new Error('Use a JPEG, PNG, or WebP photo.');
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await decodeImage(file);
  } catch {
    throw new Error('This photo could not be read. Use a JPEG, PNG, or WebP.');
  }

  try {
    const allowedOriginal =
      (file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp') &&
      file.size <= PRODUCT_IMAGE_MAX_BYTES &&
      Math.max(bitmap.width, bitmap.height) <= PRODUCT_IMAGE_MAX_EDGE;
    if (allowedOriginal) return file;

    let maxEdge = PRODUCT_IMAGE_MAX_EDGE;
    let blob: Blob | null = null;
    while (maxEdge >= 800) {
      const size = fitSize(bitmap.width, bitmap.height, maxEdge);
      const preferPng = file.type === 'image/png';
      const canvas = drawBitmap(bitmap, size.width, size.height, preferPng ? undefined : '#ffffff');
      blob = await encodeUnderLimit(canvas, preferPng);
      if (preferPng && blob.size > PRODUCT_IMAGE_MAX_BYTES) {
        const jpegCanvas = drawBitmap(bitmap, size.width, size.height, '#ffffff');
        blob = await encodeUnderLimit(jpegCanvas, false);
      }
      if (blob.size <= PRODUCT_IMAGE_MAX_BYTES) break;
      maxEdge = Math.round(maxEdge * 0.8);
    }
    if (!blob || blob.size > PRODUCT_IMAGE_MAX_BYTES) {
      throw new Error('This photo is still larger than 2 MB after resizing. Try a smaller image.');
    }
    const ext = blob.type === 'image/png' ? 'png' : 'jpg';
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.${ext}`, { type: blob.type });
  } finally {
    bitmap.close();
  }
}

export function isProductVideoFile(file: File) {
  return file.type === 'video/mp4' || /\.mp4$/i.test(file.name);
}

export function readVideoDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This video could not be read. Use an MP4.'));
    };
    video.src = url;
  });
}

export async function prepareProductVideo(file: File) {
  if (!isProductVideoFile(file)) throw new Error('Use an MP4 video.');
  if (file.size > PRODUCT_VIDEO_MAX_BYTES) throw new Error('Videos must be 20 MB or smaller.');
  const duration = await readVideoDuration(file);
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('This video could not be read. Use an MP4.');
  if (duration > 12) throw new Error('Use a video of about 10 seconds.');
  return file;
}

export function filesFromDataTransfer(data: DataTransfer | null) {
  if (!data) return [];
  const files = [...data.files];
  if (files.length) return files;
  return [...data.items]
    .filter((item) => item.kind === 'file')
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));
}
