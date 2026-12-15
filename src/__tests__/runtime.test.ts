import { api } from '../services/api';
import { agendaData, checkWindow, chartData, conferenceData, savedData } from '../services/conferenceAccess';
import { errorMessage, request, toApiError } from '../services/http';
import { confirmAction, dismissFeedback, notify, readFeedback } from '../utils/dialogs';

const info = { id: 7, title: 'GPT', status: 'active', active_start_date: '2026-09-05', active_end_date: '2026-12-06' };
const originalFetch = global.fetch;
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = originalFetch;
});

it.each(['2026-09-05T00:00:00Z', '2026-12-06T23:59:59Z'])('keeps the inclusive UTC boundary %s', time => {
  expect(() => checkWindow(info, new Date(time))).not.toThrow();
});

it.each([['2026-09-04', 'opens'], ['2026-12-07', 'ended']])('recognizes unavailable dates on %s', (day, copy) => {
  expect(() => checkWindow(info, new Date(day))).toThrow(copy);
});

it('blocks disabled conferences and missing associations', async () => {
  expect(() => checkWindow({ ...info, status: 'inactive' })).toThrow('disabled');
  const load = jest.fn();
  await expect(conferenceData('fixture', undefined, load)).rejects.toThrow('registration');
  expect(load).not.toHaveBeenCalled();
});

it('honors an authoritative 403 after a successful metadata check', async () => {
  jest.spyOn(api, 'conference').mockResolvedValue({ data: info, serverDate: '2026-10-06' });
  await expect(conferenceData('fixture', 7, async () => { throw toApiError(403, {}); })).rejects.toThrow('Conference unavailable');
});

it('keeps empty agenda distinct from invalid and failed responses', async () => {
  jest.spyOn(api, 'myAgenda').mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({}).mockRejectedValueOnce(toApiError(503, {}));
  await expect(agendaData('fixture')).resolves.toEqual([]);
  await expect(agendaData('fixture')).rejects.toThrow();
  await expect(agendaData('fixture')).rejects.toThrow('temporarily unavailable');
});

it('rejects malformed chart and bookmark payloads', async () => {
  jest.spyOn(api, 'infographics').mockResolvedValue({});
  jest.spyOn(api, 'bookmarks').mockResolvedValue({ data: [null as never] });
  await expect(chartData('fixture')).rejects.toThrow();
  await expect(savedData('fixture')).rejects.toThrow();
});

it('does not expose internal messages or validation traces', () => {
  const error = toApiError(422, { message: 'SQLSTATE error', errors: { email: ['Exception in handler'] } });
  expect(error.message).not.toContain('SQLSTATE');
  expect(error.fieldError('email')).toBeUndefined();
  expect(errorMessage(new Error('private trace'))).not.toContain('private');
});

it('rejects HTML returned as a successful mutation without replay', async () => {
  global.fetch = jest.fn(async () => ({ status: 200, ok: true, text: async () => '<html>error</html>' })) as unknown as typeof fetch;
  await expect(request('/fixture', { method: 'POST' })).rejects.toMatchObject({ kind: 'http' });
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

it.each(['timeout', 'cancelled'])('handles %s during body download', async kind => {
  const controller = new AbortController();
  global.fetch = jest.fn(async (_url, init) => ({
    ok: true, status: 200,
    text: () => new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')));
      if (kind === 'cancelled') controller.abort();
    }),
  })) as unknown as typeof fetch;
  await expect(request('/fixture', { signal: controller.signal, timeoutMs: 30 })).rejects.toMatchObject({ kind });
});

it('protects a pending destructive confirmation and ignores repeated presses', () => {
  const run = jest.fn();
  confirmAction({ title: 'Delete?', message: 'Check first', confirmLabel: 'Delete', destructive: true, onConfirm: run });
  const item = readFeedback()!;
  notify('Ready', 'Background task');
  expect(readFeedback()).toBe(item);
  dismissFeedback(item, run);
  dismissFeedback(item, run);
  expect(run).toHaveBeenCalledTimes(1);
  expect(readFeedback()).toBeNull();
});
