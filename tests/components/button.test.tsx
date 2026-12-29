import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '@/src/components/common/Button';

describe('Button', () => {
  it('renders its title and fires onPress', async () => {
    const onPress = jest.fn();
    await render(<Button title="Start Learning" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Start Learning'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button title="Disabled" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByText('Disabled'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
