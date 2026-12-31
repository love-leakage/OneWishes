/**
 * Converts Apple HEIC/HEIF image files to standard JPEG in the browser
 * so Chrome, Edge, Firefox, and the cutout engine can decode and display them.
 */

export function isHeicFile(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return (
    type === 'image/heic' ||
    type === 'image/heif' ||
    name.endsWith('.heic') ||
    name.endsWith('.heif')
  );
}

export async function ensureBrowserImageFile(file: File): Promise<File> {
  if (!isHeicFile(file)) return file;

  const mod = await import('heic2any');
  const heic2any = mod.default;
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.9,
  });

  const resultBlob = Array.isArray(converted) ? converted[0] : converted;
  if (!resultBlob) {
    throw new Error('Could not convert HEIC photo');
  }

  const jpgName = (file.name || 'photo.heic').replace(/\.(heic|heif)$/i, '.jpg');
  return new File([resultBlob], jpgName.endsWith('.jpg') ? jpgName : `${jpgName}.jpg`, {
    type: 'image/jpeg',
  });
}
