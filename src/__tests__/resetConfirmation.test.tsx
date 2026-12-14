import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';

import VerifyEmailScreen from '../Screen/User/VerifyEmailScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn() }),
  useLocalSearchParams: () => ({ mode: 'reset', email: 'fixture@example.test' }),
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'View' }));

it('shows a neutral reset confirmation without promising delivery or revealing the full email', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(<VerifyEmailScreen />); });
  const copy = view.root.findAllByType(Text).map(node => node.props.children).join(' ');
  expect(copy).toContain('If the account is eligible');
  expect(copy).not.toContain('fixture@example.test');
  expect(copy).not.toContain('link is on its way');
  await act(async () => { view.unmount(); });
});
