/// <reference types="node" />
import { TextDecoder, TextEncoder } from 'util';

import { buildProfileForm, buildTicketImportForm, XLSX_MIME } from '../services/api';
import { appendFilePart } from '../services/multipart';

/**
 * Regression test for UAT TC-14 / TC-15 ("Unsupported FormDataPart implementation").
 *
 * It uses the real multipart encoder that Expo's `fetch` runs on device, so it proves the bytes
 * the app would put on the wire. It cannot prove native file reading; that needs a device.
 */
// React Native's own FormData class, loaded untyped because the package ships no declaration for this path.
const RNFormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
const { installFormDataPatch } = jest.requireActual('expo/src/winter/FormData');
const { convertFormDataAsync } = jest.requireActual('expo/src/winter/fetch/convertFormData');

const globals = globalThis as unknown as { FormData: unknown; TextDecoder: unknown; TextEncoder: unknown };
globals.TextDecoder ??= TextDecoder;
globals.TextEncoder ??= TextEncoder;
// The same patched FormData the app gets at runtime (expo/src/winter/runtime.native.ts).
globals.FormData = installFormDataPatch(RNFormData);

const FILE_BYTES = new Uint8Array([80, 75, 3, 4, 1, 2, 3]); // "PK.." like an .xlsx
const mockOpened: string[] = [];

jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    size = 7;
    constructor(uri: string) {
      this.uri = uri;
      mockOpened.push(uri);
    }
    async bytes() {
      return new Uint8Array([80, 75, 3, 4, 1, 2, 3]);
    }
  },
}));

const BOUNDARY = '----ExpoFetchFormBoundary0000000000000000';

async function encode(form: FormData): Promise<{ text: string; body: Uint8Array }> {
  const { body } = await convertFormDataAsync(form, BOUNDARY);
  return { text: new TextDecoder('latin1').decode(body), body };
}

function includesBytes(haystack: Uint8Array, needle: Uint8Array): boolean {
  outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) if (haystack[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

describe('native multipart construction', () => {
  it('reproduces the original failure with the legacy { uri, name, type } part', async () => {
    const form = new FormData();
    form.append('conference_id', '7');
    form.append('file', { uri: 'file:///cache/tickets.xlsx', name: 'tickets.xlsx', type: XLSX_MIME } as unknown as Blob);
    await expect(convertFormDataAsync(form, BOUNDARY)).rejects.toThrow('Unsupported FormDataPart implementation');
  });

  it('encodes the ticket import with conference_id and a real file part', async () => {
    const form = buildTicketImportForm(7, { uri: 'file:///cache/tickets.xlsx', name: 'tickets.xlsx', mimeType: XLSX_MIME });
    const { text, body } = await encode(form);

    expect(text).toContain('content-disposition: form-data; name="conference_id"\r\n\r\n7\r\n');
    expect(text).toContain('content-disposition: form-data; name="file"; filename="tickets.xlsx"\r\n');
    expect(text).toContain(`content-type: ${XLSX_MIME}\r\n`);
    expect(includesBytes(body, FILE_BYTES)).toBe(true);
    expect(text.trimEnd().endsWith(`--${BOUNDARY}--`)).toBe(true);
    expect(mockOpened).toContain('file:///cache/tickets.xlsx');
  });

  it('keeps the filename extension and type for CSV uploads', async () => {
    const form = buildTicketImportForm(3, { uri: 'file:///cache/list.csv', name: 'list.csv', mimeType: 'text/csv' });
    const { text } = await encode(form);
    expect(text).toContain('filename="list.csv"');
    expect(text).toContain('content-type: text/csv');
  });

  it('builds the profile photo upload with the method override and the six required fields', async () => {
    const form = buildProfileForm(
      {
        name: 'Test Attendee',
        phone: '15550001234',
        company_name: 'Example Co',
        designation: 'Engineer',
        city: 'Austin',
        state: 'TX',
        linkedin_url: null, // explicit clear
        // area_of_interest and remarks omitted: the server keeps their stored values
      },
      { uri: 'file:///cache/profile-photo.jpg', name: 'profile-photo.jpg', mimeType: 'image/jpeg' },
    );
    const { text } = await encode(form);

    expect(text).toContain('name="_method"\r\n\r\nPUT\r\n');
    for (const field of ['name', 'phone', 'company_name', 'designation', 'city', 'state']) {
      expect(text).toContain(`content-disposition: form-data; name="${field}"\r\n`);
    }
    expect(text).toContain('name="linkedin_url"\r\n\r\n\r\n'); // empty value clears it
    expect(text).not.toContain('name="area_of_interest"');
    expect(text).not.toContain('name="remarks"');
    expect(text).toContain('name="photo"; filename="profile-photo.jpg"\r\n');
    expect(text).toContain('content-type: image/jpeg\r\n');
  });

  it('uses the browser File directly on web', () => {
    const form = new FormData();
    const blob = new Blob(['a,b'], { type: 'text/csv' });
    appendFilePart(form, 'file', { uri: '', name: 'list.csv', mimeType: 'text/csv', webFile: blob }, () => {
      throw new Error('native reader must not be used on web');
    });
    expect(form.get('file')).toBe(blob);
  });
});
