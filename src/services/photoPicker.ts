import { Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';

import { preparePhoto, type ImageBackend, type PreparedPhoto } from '../utils/profileImage';

export type PickSource = 'camera' | 'library';

export type PickOutcome =
  | { status: 'picked'; photo: PreparedPhoto }
  | { status: 'cancelled' }
  | { status: 'denied'; canAskAgain: boolean; source: PickSource };

const nativeBackend: ImageBackend = {
  encodeJpeg: async (uri, size, quality) => {
    const context = ImageManipulator.manipulate(uri);
    if (size) context.resize(size);
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: quality });
    return { uri: saved.uri, width: saved.width, height: saved.height };
  },
  sizeOf: (uri) => {
    try {
      const size = new File(uri).size;
      return typeof size === 'number' ? size : null;
    } catch {
      return null;
    }
  },
  remove: (uri) => discardPreparedPhoto(uri),
};

/** Deletes a temporary JPEG produced by this module. Only ever called with URIs it created. */
export function discardPreparedPhoto(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Cache files are reclaimed by the OS anyway.
  }
}

/**
 * Lets the user take or choose a photo and returns it converted for upload.
 *
 * Permissions: the camera needs an explicit grant. The photo library uses the system picker,
 * which on current iOS and Android gives access only to the item the user selects, so limited
 * library access needs no special handling.
 */
export async function pickProfilePhoto(source: PickSource): Promise<PickOutcome> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain, source };
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
    exif: false,
  };

  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || !result.assets?.length) return { status: 'cancelled' };

  const asset = result.assets[0];
  const photo = await preparePhoto({ uri: asset.uri, width: asset.width, height: asset.height }, nativeBackend);
  return { status: 'picked', photo };
}

export function openAppSettings(): void {
  void Linking.openSettings();
}
