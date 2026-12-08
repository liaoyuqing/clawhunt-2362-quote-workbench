import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { pick, renderWorkbench } from '../test/pageHarness';

describe('AC3 草稿水印与审核后批量下载', () => {
  it('未审核时预览带草稿水印，且没有批量下载按钮', async () => {
    await renderWorkbench();
    expect(screen.getByTestId('review-status-tag')).toHaveTextContent('待审核');
    expect(screen.getByTestId('quote-workbench')).toHaveAttribute('data-review-status', 'pending_review');
    const preview = screen.getByTestId('preview-card');
    expect(preview).toHaveAttribute('data-watermark', 'true');
    expect(screen.getByTestId('preview-watermark')).toBeInTheDocument();
    expect(within(screen.getByTestId('preview-watermark')).getAllByText('草稿').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('batch-download')).not.toBeInTheDocument();
  });

  it('审核通过后水印消失并出现批量下载按钮', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002', 'q-003']);
    await user.click(screen.getByTestId('approve-project'));
    await waitFor(() => expect(screen.getByTestId('quote-workbench')).toHaveAttribute('data-review-status', 'approved'));
    expect(screen.queryByTestId('preview-watermark')).not.toBeInTheDocument();
    expect(screen.getByTestId('preview-card')).toHaveAttribute('data-watermark', 'false');
    expect(screen.getByTestId('review-status-tag')).toHaveTextContent('审核已通过');
    expect(screen.getByTestId('batch-download')).toBeInTheDocument();
    expect(screen.getByTestId('batch-download')).toBeEnabled();
  });

  it('审核通过但入选不足 3 条时批量下载按钮禁用', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002']);
    await user.click(screen.getByTestId('approve-project'));
    await waitFor(() => expect(screen.getByTestId('batch-download')).toBeInTheDocument());
    expect(screen.getByTestId('batch-download')).toBeDisabled();
  });

  it('预览跟随最近勾选的金句，并实时切换 4 个模板', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001']);
    expect(screen.getByTestId('preview-meta')).toHaveTextContent('当前预览：q-001');
    await pick(user, ['q-004']);
    expect(screen.getByTestId('preview-meta')).toHaveTextContent('当前预览：q-004');

    expect(screen.getByTestId('preview-card')).toHaveAttribute('data-template', 'editorial');
    await user.click(screen.getByText('午夜深蓝'));
    expect(screen.getByTestId('preview-card')).toHaveAttribute('data-template', 'midnight');
    await user.click(screen.getByText('便签手记'));
    expect(screen.getByTestId('preview-card')).toHaveAttribute('data-template', 'paper');
    await user.click(screen.getByText('极光渐变'));
    expect(screen.getByTestId('preview-card')).toHaveAttribute('data-template', 'aurora');
  });
});

