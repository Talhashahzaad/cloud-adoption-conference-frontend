import {
  ENCODE_STEPS,
  fitWithin,
  isAcceptablePhotoSize,
  PHOTO_MAX_BYTES,
  PhotoPreparationError,
  preparePhoto,
  type ImageBackend,
} from '../utils/profileImage';

describe('fitWithin', () => {
  it('scales the longer side down and preserves aspect ratio', () => {
    expect(fitWithin(4032, 3024, 1024)).toEqual({ width: 1024, height: 768 });
    expect(fitWithin(3024, 4032, 1024)).toEqual({ width: 768, height: 1024 });
    expect(fitWithin(2000, 2000, 1024)).toEqual({ width: 1024, height: 1024 });
  });

  it('never upscales', () => {
    expect(fitWithin(600, 400, 1024)).toEqual({ width: 600, height: 400 });
  });
});

describe('size check', () => {
  it('accepts up to exactly 2 MiB and rejects anything else', () => {
    expect(isAcceptablePhotoSize(PHOTO_MAX_BYTES)).toBe(true);
    expect(isAcceptablePhotoSize(PHOTO_MAX_BYTES + 1)).toBe(false);
    expect(isAcceptablePhotoSize(0)).toBe(false);
    expect(isAcceptablePhotoSize(null)).toBe(false);
  });
});

function backendReturning(sizes: number[]): ImageBackend & { removed: string[]; calls: { quality: number; width?: number }[] } {
  const removed: string[] = [];
  const calls: { quality: number; width?: number }[] = [];
  let attempt = 0;
  const sizeByUri = new Map<string, number>();
  return {
    removed,
    calls,
    encodeJpeg: async (_uri, size, quality) => {
      const uri = `file:///cache/out-${attempt}.jpg`;
      sizeByUri.set(uri, sizes[Math.min(attempt, sizes.length - 1)]);
      attempt += 1;
      calls.push({ quality, width: size?.width });
      return { uri, width: size?.width ?? 4032, height: size?.height ?? 3024 };
    },
    sizeOf: (uri) => sizeByUri.get(uri) ?? null,
    remove: (uri) => {
      removed.push(uri);
    },
  };
}

describe('preparePhoto', () => {
  const source = { uri: 'file:///photos/IMG_0001.HEIC', width: 4032, height: 3024 };

  it('returns a JPEG named and typed for the upload on the first acceptable attempt', async () => {
    const backend = backendReturning([300_000]);
    const photo = await preparePhoto(source, backend);
    expect(photo.file).toEqual({ uri: 'file:///cache/out-0.jpg', name: 'profile-photo.jpg', mimeType: 'image/jpeg' });
    expect(photo.width).toBe(1024);
    expect(photo.bytes).toBe(300_000);
    expect(backend.removed).toEqual([]);
  });

  it('does not assume compression worked: retries smaller until the measured size fits', async () => {
    const backend = backendReturning([5_000_000, 3_000_000, 1_500_000]);
    const photo = await preparePhoto(source, backend);
    expect(photo.file.uri).toBe('file:///cache/out-2.jpg');
    expect(backend.calls).toHaveLength(3);
    expect(backend.calls[2].width).toBe(ENCODE_STEPS[2].maxAxis);
    // Rejected intermediates are cleaned up; the original is never passed to remove().
    expect(backend.removed).toEqual(['file:///cache/out-0.jpg', 'file:///cache/out-1.jpg']);
    expect(backend.removed).not.toContain(source.uri);
  });

  it('fails clearly when no attempt gets under the limit', async () => {
    const backend = backendReturning([9_000_000]);
    await expect(preparePhoto(source, backend)).rejects.toMatchObject({ reason: 'too_large' });
    expect(backend.removed).toHaveLength(ENCODE_STEPS.length);
  });

  it('reports an undecodable image (for example HEIC on a device without a decoder)', async () => {
    const backend: ImageBackend = {
      encodeJpeg: async () => {
        throw new Error('Unable to decode');
      },
      sizeOf: () => null,
      remove: () => undefined,
    };
    await expect(preparePhoto(source, backend)).rejects.toBeInstanceOf(PhotoPreparationError);
    await expect(preparePhoto(source, backend)).rejects.toMatchObject({ reason: 'decode' });
  });

  it('learns the dimensions on the first pass when the picker did not report them', async () => {
    const backend = backendReturning([4_000_000, 400_000]);
    const photo = await preparePhoto({ uri: 'file:///photos/unknown.png' }, backend);
    expect(backend.calls[0].width).toBeUndefined();
    expect(backend.calls[1].width).toBe(1024);
    expect(photo.width).toBe(1024);
  });
});
