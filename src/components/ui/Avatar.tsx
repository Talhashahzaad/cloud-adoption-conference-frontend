import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { isPrivatePhotoUrl } from '../../config/env';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme/tokens';
import { initialsOf } from '../../utils/people';

const PALETTE = ['#7C3AED', '#067647', '#B54708', '#8B55ED', '#C4232F', '#0B7285'];

type Props = {
  name?: string | null;
  /** photo_url from the API. Private: fetched with the viewer's bearer token. */
  photoUrl?: string | null;
  size?: number;
  /** Stable index (e.g. list position or id) used to pick the placeholder colour. */
  colorSeed?: number;
  /** Changes when the image behind an unchanged URL was replaced. */
  version?: number;
  /** Local preview (a just-picked photo) shown instead of the remote image. */
  localUri?: string | null;
};

/**
 * Profile photo with an initials placeholder.
 *
 * Security notes:
 * - The bearer token is sent as a header and only to URLs inside the configured API.
 *   A photo_url pointing anywhere else is ignored and the placeholder is shown.
 * - Images are cached in memory only and keyed by the viewing account, so one account's
 *   private photos are never written to disk or served to the next person on the device.
 */
export default function Avatar({ name, photoUrl, size = 44, colorSeed = 0, version = 0, localUri }: Props) {
  const { user } = useAuth();
  // Remembers which source failed, so a new URL or version is retried without an effect.
  const [failedSource, setFailedSource] = useState<string | null>(null);

  const token = user?.token;
  const remote = photoUrl && token && isPrivatePhotoUrl(photoUrl) ? photoUrl : null;

  const revision = `${user?.photoVersion ?? 0}:${version}`;
  const sourceKey = `${user?.id}:${localUri ?? remote}#${revision}`;
  const [loadedSource, setLoadedSource] = useState<string | null>(null);
  const ready = loadedSource === sourceKey && failedSource !== sourceKey;
  const dimension = { width: size, height: size, borderRadius: Math.round(size * 0.28) };
  const label = name ? `${name} profile photo` : 'Profile photo';

  const source = localUri ? { uri: localUri } : remote ? {
    uri: remote,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json, image/*' },
    cacheKey: `viewer:${user?.id ?? 'unknown'}|${remote}|v${revision}`,
  } : null;
  return (
    <View
      accessible
      accessibilityLabel={ready ? label : name ? `${name} initials` : 'No profile photo'}
      accessibilityRole="image"
      style={[dimension, styles.placeholder, { backgroundColor: PALETTE[Math.abs(colorSeed) % PALETTE.length] }]}
    >
      {!ready ? (
        <Text allowFontScaling={false} style={[styles.initials, { fontSize: Math.max(12, Math.round(size * 0.36)) }]}>
          {initialsOf(name)}
        </Text>
      ) : null}
      {source && failedSource !== sourceKey ? (
        <Image
          key={sourceKey}
          cachePolicy="memory"
          contentFit="cover"
          onLoad={() => setLoadedSource(sourceKey)}
          onError={() => setFailedSource(sourceKey)}
          recyclingKey={sourceKey}
          source={source}
          style={[dimension, { position: 'absolute', opacity: ready ? 1 : 0 }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.onPrimary, fontWeight: '800' },
});
