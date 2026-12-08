import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SubmitBar } from './SubmitBar';

describe('AC1 提交按钮：3–5 条才可用', () => {
  it.each([
    [0, false],
    [2, false],
    [3, true],
    [4, true],
    [5, true],
    [6, false],
    [7, false],
  ])('已选 %i 条时可用性为 %s', (count, enabled) => {
    render(<SubmitBar selectedCount={count} onSubmit={vi.fn()} />);
    const button = screen.getByTestId('submit-selection');
    if (enabled) {
      expect(button).toBeEnabled();
    } else {
      expect(button).toBeDisabled();
    }
  });

  it('多于 5 条时给出超出上限提示', () => {
    render(<SubmitBar selectedCount={6} onSubmit={vi.fn()} />);
    expect(screen.getByTestId('selection-hint')).toHaveTextContent('超出上限 1 条');
    expect(screen.getByTestId('submit-bar')).toHaveAttribute('data-can-submit', 'false');
  });

  it('满 3 条才触发提交回调', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const { rerender } = render(<SubmitBar selectedCount={2} onSubmit={onSubmit} />);
    await user.click(screen.getByTestId('submit-selection'));
    expect(onSubmit).not.toHaveBeenCalled();
    rerender(<SubmitBar selectedCount={3} onSubmit={onSubmit} />);
    await user.click(screen.getByTestId('submit-selection'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

