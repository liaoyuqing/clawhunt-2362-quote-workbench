import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { candidateCheckbox, pick, renderWorkbench } from '../test/pageHarness';

describe('AC1 提交按钮可用性（页面）', () => {
  it('初始未选择时提交按钮不可用，提示还需再选 3 条', async () => {
    await renderWorkbench();
    expect(screen.getByTestId('submit-selection')).toBeDisabled();
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 0 / 5');
    expect(screen.getByTestId('selection-hint')).toHaveTextContent('还需再选 3 条');
  });

  it('选到 2 条仍不可用，第 3 条后变为可用', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002']);
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 2 / 5');
    expect(screen.getByTestId('submit-selection')).toBeDisabled();
    expect(screen.getByTestId('selection-hint')).toHaveTextContent('还需再选 1 条');

    await pick(user, ['q-003']);
    expect(screen.getByTestId('submit-selection')).toBeEnabled();
    expect(screen.getByTestId('selection-hint')).toHaveTextContent('已满足入选数量');
  });

  it('4 条与 5 条都保持可用', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002', 'q-003', 'q-004']);
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 4 / 5');
    expect(screen.getByTestId('submit-selection')).toBeEnabled();
    await pick(user, ['q-006']);
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 5 / 5');
    expect(screen.getByTestId('submit-selection')).toBeEnabled();
  });

  it('已满 5 条时第 6 条被拒绝，仍保持 5 条且按钮可用', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002', 'q-003', 'q-004', 'q-006']);
    await user.click(candidateCheckbox('q-008'));
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 5 / 5');
    expect(candidateCheckbox('q-008')).not.toBeChecked();
    expect(screen.getByTestId('notice')).toHaveTextContent('最多选择 5 条');
    expect(screen.getByTestId('submit-selection')).toBeEnabled();
  });

  it('取消一条后降到 4 条仍可用，再降到 2 条重新不可用', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002', 'q-003']);
    await user.click(candidateCheckbox('q-002'));
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 2 / 5');
    expect(screen.getByTestId('submit-selection')).toBeDisabled();
  });
});

