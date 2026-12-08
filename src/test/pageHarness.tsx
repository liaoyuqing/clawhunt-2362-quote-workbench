import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { configureMockApi, resetMockApi } from '../api/mockApi';
import { QuoteWorkbenchPage } from '../pages/QuoteWorkbenchPage';

export const TEST_PROJECT_ID = 'prj-2026-001';

/** 每个用例前重置接口桩状态并把 mock 延迟降到 0 */
export function prepareMockApi(): void {
  configureMockApi({ latencyMs: 0 });
  resetMockApi();
}

export async function renderWorkbench(): Promise<UserEvent> {
  prepareMockApi();
  const user = userEvent.setup();
  render(<QuoteWorkbenchPage projectId={TEST_PROJECT_ID} />);
  await screen.findByTestId('candidate-list');
  return user;
}

export function candidateCheckbox(id: string): HTMLInputElement {
  const wrapper = screen.getByTestId(`pick-${id}`);
  const input = wrapper.querySelector('input');
  if (!input) {
    throw new Error(`找不到 ${id} 的复选框`);
  }
  return input as HTMLInputElement;
}

export async function pick(user: UserEvent, ids: string[]): Promise<void> {
  for (const id of ids) {
    await user.click(candidateCheckbox(id));
  }
}

