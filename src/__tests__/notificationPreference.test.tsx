import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import NotificationPreference from '../components/NotificationPreference';
import { api } from '../services/api';

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]),
}));

const original = global.fetch;
const fetchMock = jest.fn();
let view: ReactTestRenderer;
const response = (enabled: unknown) => ({
  ok: true, status: 200, headers: { get: () => null },
  text: async () => JSON.stringify({ success: true, data: { push_notifications_enabled: enabled } }),
});
const toggle = () => view.root.findAll(node => typeof node.props.onValueChange === 'function')[0]?.props;
async function open() {
  await act(async () => { view = create(<NotificationPreference token="fixture" />); });
}
beforeEach(() => { global.fetch = fetchMock.mockReset(); });
afterEach(async () => {
  global.fetch = original;
  if (view) await act(async () => { view.unmount(); });
});

it('loads the saved value and sends a single authenticated boolean PUT for rapid taps', async () => {
  let finish!: (value: ReturnType<typeof response>) => void;
  fetchMock.mockResolvedValueOnce(response(true)).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await open();
  expect(toggle().value).toBe(true);
  await act(async () => { toggle().onValueChange(false); toggle().onValueChange(false); });
  expect(toggle().disabled).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [url, options] = fetchMock.mock.calls[1];
  expect(url).toMatch(/\/api\/me\/notifications$/);
  expect(options.method).toBe('PUT');
  expect(options.headers.Authorization).toBe('Bearer fixture');
  expect(JSON.parse(options.body)).toEqual({ push_notifications_enabled: false });
  await act(async () => { finish(response(false)); });
  expect(toggle().value).toBe(false);
  expect(toggle().disabled).toBe(false);
});

it.each([true, false])('reconciles failed writes with GET when the saved value is %s', async saved => {
  fetchMock.mockResolvedValueOnce(response(false)).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(response(saved));
  await open();
  await act(async () => { toggle().onValueChange(true); });
  expect(fetchMock.mock.calls.map(call => call[1].method)).toEqual(['GET', 'PUT', 'GET']);
  expect(toggle().value).toBe(saved);
  expect(view.root.findAllByProps({ accessibilityRole: 'alert' }).length > 0).toBe(!saved);
});

it('offers retry after a failed read without guessing the preference', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(response(false));
  await open();
  expect(toggle()).toBeUndefined();
  await act(async () => { view.root.findAll(node => typeof node.props.onPress === 'function')[0].props.onPress(); });
  expect(toggle().value).toBe(false);
});

it('rejects a string boolean', async () => {
  fetchMock.mockResolvedValueOnce(response('false'));
  await expect(api.notificationPreference('fixture')).rejects.toThrow('could not be confirmed');
});
