import DateTimePicker from '@react-native-community/datetimepicker';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import DateField from '../components/ui/DateField';

jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null }));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));

async function open(value: string, mode: 'date' | 'datetime', minimumDate?: string) {
  const change = jest.fn();
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(<DateField label="Date" value={value} mode={mode} minimumDate={minimumDate} onChange={change} />);
  });
  const press = (i: number) => act(async () => { view.root.findAll(node => node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function', { deep: false })[i].props.onPress(); });
  await press(0);
  const picker = view.root.findByType(DateTimePicker);
  const choose = (date: Date) => act(async () => { picker.props.onValueChange({}, date); });
  return { press, change, choose, picker };
}

it('preloads the saved local day and discards cancelled changes', async () => {
  const { picker, choose, press, change } = await open('2030-01-12', 'date');
  expect(picker.props.value.getDate()).toBe(12);
  await choose(new Date(2030, 0, 13));
  await press(1);
  expect(change).not.toHaveBeenCalled();
});

it('commits a selected local day only on Done', async () => {
  const { choose, press, change } = await open('', 'date');
  await choose(new Date(2030, 0, 13, 0, 5));
  expect(change).not.toHaveBeenCalled();
  await press(2);
  expect(change).toHaveBeenCalledWith('2030-01-13');
});

it('bounds an earlier end date even without moving the picker', async () => {
  const { press, change } = await open('2030-01-12', 'date', '2030-02-01');
  await press(2);
  expect(change).toHaveBeenCalledWith('2030-02-01');
});

it('commits schedule time in local wall-clock minutes', async () => {
  const { choose, press, change } = await open('', 'datetime');
  await choose(new Date(2030, 0, 13, 23, 55));
  await press(2);
  expect(change).toHaveBeenCalledWith('2030-01-13 23:55');
});
