import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { candidateCheckbox, pick, renderWorkbench } from '../test/pageHarness';

describe('AC2 敏感标记候选置灰且不可勾选', () => {
  it('pending 候选整卡置灰、复选框禁用、标记不可入选', async () => {
    await renderWorkbench();
    const card = screen.getByTestId('candidate-q-005');
    expect(card).toHaveAttribute('data-selectable', 'false');
    expect(card.className).toContain('candidate--muted');
    expect(card).toHaveAttribute('aria-disabled', 'true');
    expect(candidateCheckbox('q-005')).toBeDisabled();
    expect(screen.getByTestId('sensitive-tag-q-005')).toHaveTextContent('敏感待复核 · 不可入选');
    expect(screen.getByTestId('sensitive-note-q-005')).toHaveTextContent('待合规复核');
  });

  it('点击 pending 候选的复选框不会入选', async () => {
    const user = await renderWorkbench();
    await user.click(candidateCheckbox('q-005'));
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 0 / 5');
    expect(candidateCheckbox('q-005')).not.toBeChecked();
  });

  it('remove 候选同样置灰且不可勾选', async () => {
    const user = await renderWorkbench();
    const card = screen.getByTestId('candidate-q-007');
    expect(card.className).toContain('candidate--muted');
    expect(candidateCheckbox('q-007')).toBeDisabled();
    expect(screen.getByTestId('sensitive-tag-q-007')).toHaveTextContent('已剔除 · 不可入选');
    await user.click(candidateCheckbox('q-007'));
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 0 / 5');
  });

  it('敏感候选置灰不影响正常候选勾选', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002', 'q-003']);
    expect(screen.getByTestId('selection-count')).toHaveTextContent('已选 3 / 5');
    expect(screen.getByTestId('submit-selection')).toBeEnabled();
    expect(candidateCheckbox('q-005')).not.toBeChecked();
  });

  it('候选列表统计区分可入选与敏感数量', async () => {
    await renderWorkbench();
    expect(screen.getByText(/8 条候选 · 6 条可入选 · 敏感标记 2 条/)).toBeInTheDocument();
  });
});

