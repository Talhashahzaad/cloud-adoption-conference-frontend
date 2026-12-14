import { Platform } from 'react-native';

export const REPORT_NAME = 'attendees-report.csv';

export async function clearPrivateReport() {
  if (Platform.OS === 'web') return;
  const { File, Paths } = await import('expo-file-system');
  const report = new File(Paths.cache, REPORT_NAME);
  if (report.exists) report.delete();
}

type ShareRequest = {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
  /** iOS uniform type identifier, so the share sheet offers the right apps. */
  uti?: string;
  dialogTitle: string;
};

type BrowserGlobals = {
  URL: { createObjectURL: (blob: Blob) => string; revokeObjectURL: (url: string) => void };
  document: {
    createElement: (tag: 'a') => { href: string; download: string; click: () => void };
    body: { appendChild: (node: unknown) => void; removeChild: (node: unknown) => void };
  };
};

/**
 * Writes downloaded bytes to the app cache and hands the file to the system share sheet
 * (Save to Files, open in Excel/Numbers, AirDrop...). Resolves 'shared' when the sheet was
 * shown and 'saved' when sharing is unavailable and the file was only written.
 */
export async function saveAndShareFile({ bytes, fileName, mimeType, uti, dialogTitle }: ShareRequest): Promise<'shared' | 'saved'> {
  if (Platform.OS === 'web') {
    const browser = globalThis as unknown as BrowserGlobals;
    const url = browser.URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeType }));
    const link = browser.document.createElement('a');
    link.href = url;
    link.download = fileName;
    browser.document.body.appendChild(link);
    link.click();
    browser.document.body.removeChild(link);
    browser.URL.revokeObjectURL(url);
    return 'saved';
  }

  const { File, Paths } = await import('expo-file-system');
  const Sharing = await import('expo-sharing');

  const file = new File(Paths.cache, fileName);
  // Replace any copy from an earlier download so stale content is never shared.
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle, UTI: uti });
    return 'shared';
  }
  return 'saved';
}
