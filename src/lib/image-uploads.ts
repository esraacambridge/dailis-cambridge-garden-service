import * as UTIF from 'utif';

const MAX_SOURCE_SIZE = 100 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 80_000_000;
const optimizedImageCache = new WeakMap<File, Map<number, Promise<File>>>();

type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'bmp' | 'tiff' | 'svg' | 'heic' | 'avif';

export function sameFile(first: File, second: File) {
  return first.name === second.name
    && first.size === second.size
    && first.lastModified === second.lastModified
    && first.type === second.type;
}

export function appendUniqueFiles(current: File[], selected: File[]) {
  const result = [...current];
  for (const file of selected) {
    if (!result.some(existing => sameFile(existing, file))) result.push(file);
  }
  return result;
}

export async function mapWithConcurrency<T, R>(items: T[], concurrency: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  let failed = false;
  let failure: unknown;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (!failed) {
      const index = next++;
      if (index >= items.length) return;
      try {
        results[index] = await work(items[index]);
      } catch (error) {
        failed = true;
        failure = error;
      }
    }
  });
  await Promise.all(workers);
  if (failed) throw failure;
  return results;
}

async function detectFormat(file: File): Promise<ImageFormat> {
  if (file.size === 0 || file.size > MAX_SOURCE_SIZE) throw new Error('Invalid image size.');
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const ascii = String.fromCharCode(...bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (ascii.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (ascii.startsWith('GIF87a') || ascii.startsWith('GIF89a')) return 'gif';
  if (ascii.startsWith('BM')) return 'bmp';
  if (ascii.startsWith('II*\x00') || ascii.startsWith('MM\x00*')) return 'tiff';
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'webp';
  if (ascii.slice(4, 8) === 'ftyp') {
    const brands = ascii.slice(8).toLowerCase();
    if (brands.includes('avif') || brands.includes('avis')) return 'avif';
    if (['heic', 'heix', 'hevc', 'hevx', 'heif', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'].some(brand => brands.includes(brand))) return 'heic';
  }

  const text = new TextDecoder().decode(await file.slice(0, 4096).arrayBuffer()).replace(/^\uFEFF/, '').trimStart();
  if (text.startsWith('<') && /<svg(?:\s|>)/i.test(text) && !/<!DOCTYPE|<!ENTITY/i.test(text)) return 'svg';
  throw new Error('Unsupported or invalid image.');
}

function rasterizeSvg(file: File) {
  return file.text().then(text => {
    const document = new DOMParser().parseFromString(text, 'image/svg+xml');
    const root = document.documentElement;
    if (root.localName.toLowerCase() !== 'svg' || document.querySelector('parsererror')) throw new Error('Invalid SVG image.');
    root.querySelectorAll('script, foreignObject, iframe, object, embed, style').forEach(element => element.remove());
    root.querySelectorAll('*').forEach(element => {
      for (const attribute of Array.from(element.attributes)) {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.trim();
        if (name.startsWith('on') || (name === 'style' && /url\s*\(|expression\s*\(/i.test(value))) element.removeAttribute(attribute.name);
        else if ((name === 'href' || name === 'xlink:href') && !value.startsWith('#')) element.removeAttribute(attribute.name);
      }
    });
    return new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' });
  });
}

async function createTiffCanvas(file: File) {
  const buffer = await file.arrayBuffer();
  const directories = UTIF.decode(buffer);
  const first = directories[0];
  if (!first) throw new Error('Invalid TIFF image.');
  const width = Array.isArray(first.t256) ? Number(first.t256[0]) : 0;
  const height = Array.isArray(first.t257) ? Number(first.t257[0]) : 0;
  if (!width || !height || width * height > MAX_IMAGE_PIXELS) throw new Error('Invalid TIFF image.');
  UTIF.decodeImage(buffer, first);
  const canvas = document.createElement('canvas');
  canvas.width = first.width;
  canvas.height = first.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is unavailable.');
  const rgba = UTIF.toRGBA8(first);
  context.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength), first.width, first.height), 0, 0);
  return canvas;
}

async function createSvgCanvas(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > MAX_IMAGE_PIXELS) {
      throw new Error('Invalid SVG image dimensions.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable.');
    context.drawImage(image, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
}

export function optimiseImage(file: File, maxOutputSize: number): Promise<File> {
  let cachedSizes = optimizedImageCache.get(file);
  if (!cachedSizes) {
    cachedSizes = new Map<number, Promise<File>>();
    optimizedImageCache.set(file, cachedSizes);
  }
  const cached = cachedSizes.get(maxOutputSize);
  if (cached) return cached;
  const task = processImage(file, maxOutputSize);
  cachedSizes.set(maxOutputSize, task);
  void task.catch(() => {
    if (cachedSizes?.get(maxOutputSize) === task) cachedSizes.delete(maxOutputSize);
  });
  return task;
}

async function processImage(file: File, maxOutputSize: number): Promise<File> {
  const format = await detectFormat(file);
  let bitmap: ImageBitmap | null = null;
  let sourceCanvas: HTMLCanvasElement;
  try {
    if (format === 'tiff') {
      sourceCanvas = await createTiffCanvas(file);
    } else if (format === 'svg') {
      sourceCanvas = await createSvgCanvas(await rasterizeSvg(file));
    } else {
      let source: Blob = file;
      if (format === 'heic') {
        const { default: heic2any } = await import('heic2any');
        const converted = await heic2any({ blob: file, toType: 'image/png' });
        source = Array.isArray(converted) ? converted[0] : converted;
        if (!source) throw new Error('Invalid HEIC image.');
      }
      bitmap = await createImageBitmap(source);
      if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) throw new Error('Invalid image dimensions.');
      sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = bitmap.width;
      sourceCanvas.height = bitmap.height;
      const sourceContext = sourceCanvas.getContext('2d');
      if (!sourceContext) throw new Error('Image processing is unavailable.');
      sourceContext.drawImage(bitmap, 0, 0);
    }

    let scale = Math.min(1, 2000 / Math.max(sourceCanvas.width, sourceCanvas.height));
    let quality = 0.84;
    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(sourceCanvas.width * scale));
      canvas.height = Math.max(1, Math.round(sourceCanvas.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable.');
      context.drawImage(sourceCanvas, 0, 0, canvas.width, canvas.height);
      const blob = await canvasBlob(canvas, 'image/webp', quality);
      if (blob && blob.type === 'image/webp' && blob.size <= maxOutputSize) {
        const stem = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
        return new File([blob], `${stem}.webp`, { type: 'image/webp', lastModified: file.lastModified });
      }
      if (attempt === 5) break;
      if (quality > 0.66) quality -= 0.06;
      else scale *= 0.8;
    }
    throw new Error('Image could not be optimized to a supported size.');
  } finally {
    bitmap?.close();
  }
}
