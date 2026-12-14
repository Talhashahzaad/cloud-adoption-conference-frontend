import type { UploadFile } from '../services/multipart';

/** Server limits for profile photos (UpdateProfileRequest). */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MAX_AXIS_SERVER = 4096;
/** Client target: plenty for an avatar and keeps uploads small on mobile data. */
export const PHOTO_TARGET_AXIS = 1024;

export type EncodeStep = { maxAxis: number; quality: number };

/**
 * Progressive attempts, largest first. Compression alone does not guarantee a size, so each
 * result is measured and the next, smaller step is tried until the file fits.
 */
export const ENCODE_STEPS: readonly EncodeStep[] = [
  { maxAxis: 1024, quality: 0.82 },
  { maxAxis: 1024, quality: 0.65 },
  { maxAxis: 800, quality: 0.6 },
  { maxAxis: 640, quality: 0.5 },
  { maxAxis: 480, quality: 0.4 },
];

/** Target size that fits inside `maxAxis` on the longer side, preserving aspect ratio and never upscaling. */
export function fitWithin(width: number, height: number, maxAxis: number): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: maxAxis, height: maxAxis };
  const longest = Math.max(width, height);
  if (longest <= maxAxis) return { width: Math.round(width), height: Math.round(height) };
  const scale = maxAxis / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function isAcceptablePhotoSize(bytes: number | null | undefined): bytes is number {
  return typeof bytes === 'number' && bytes > 0 && bytes <= PHOTO_MAX_BYTES;
}

export class PhotoPreparationError extends Error {
  constructor(
    message: string,
    readonly reason: 'decode' | 'too_large',
  ) {
    super(message);
    this.name = 'PhotoPreparationError';
  }
}

export type EncodedImage = { uri: string; width: number; height: number };

/** The native operations the preparation loop needs. Injected so the loop is unit-testable. */
export type ImageBackend = {
  /** Decodes `uri` (HEIC/HEIF included where the device supports it), applies its orientation, resizes and writes a JPEG. */
  encodeJpeg: (uri: string, size: { width: number; height: number } | null, quality: number) => Promise<EncodedImage>;
  sizeOf: (uri: string) => number | null;
  remove: (uri: string) => void;
};

export type PreparedPhoto = { file: UploadFile; width: number; height: number; bytes: number };

/**
 * Converts a picked image into a JPEG the API accepts.
 *
 * Re-encoding also bakes in the EXIF orientation and drops the remaining metadata (GPS position,
 * device details) because only pixel data is written to the new file.
 * Temporary files created here are deleted when they are not the returned result; the user's
 * original image is never touched.
 */
export async function preparePhoto(
  source: { uri: string; width?: number; height?: number },
  backend: ImageBackend,
  steps: readonly EncodeStep[] = ENCODE_STEPS,
): Promise<PreparedPhoto> {
  let knownWidth = source.width ?? 0;
  let knownHeight = source.height ?? 0;

  for (const step of steps) {
    const size = knownWidth > 0 && knownHeight > 0 ? fitWithin(knownWidth, knownHeight, step.maxAxis) : null;

    let encoded: EncodedImage;
    try {
      encoded = await backend.encodeJpeg(source.uri, size, step.quality);
    } catch {
      throw new PhotoPreparationError(
        'This image could not be read on your device. Please choose a different photo (JPEG or PNG work best).',
        'decode',
      );
    }

    // Dimensions were unknown: the first pass ran unresized, so learn them and resize on the next pass if needed.
    if (!size) {
      knownWidth = encoded.width;
      knownHeight = encoded.height;
    }

    const bytes = backend.sizeOf(encoded.uri);
    const withinAxis = Math.max(encoded.width, encoded.height) <= PHOTO_MAX_AXIS_SERVER;
    if (isAcceptablePhotoSize(bytes) && withinAxis && (size !== null || Math.max(encoded.width, encoded.height) <= step.maxAxis)) {
      return {
        file: { uri: encoded.uri, name: 'profile-photo.jpg', mimeType: 'image/jpeg' },
        width: encoded.width,
        height: encoded.height,
        bytes,
      };
    }
    backend.remove(encoded.uri);
  }

  throw new PhotoPreparationError(
    'This photo is still larger than 2 MB after compression. Please choose a different photo.',
    'too_large',
  );
}
