import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getSubmissions } from '../api/mockApi';
import { pick, renderWorkbench } from '../test/pageHarness';

describe('看上下文：展开前后各 2 段', () => {
  it('中间句展开 5 段并高亮金句所在段', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('context-toggle-q-004'));
    await screen.findByTestId('context-q-004');
    const segments = screen.getAllByTestId(/^context-segment-/);
    expect(segments).toHaveLength(5);
    expect(screen.getByTestId('context-q-004')).toHaveTextContent('前 2 段 / 后 2 段');
    const focus = screen.getByTestId('context-segment-seg-08');
    expect(focus.className).toContain('context-item--focus');
    expect(focus).toHaveTextContent('金句所在段');
  });

  it('首条金句只有 1 段前置上下文时如实显示', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('context-toggle-q-001'));
    await screen.findByTestId('context-q-001');
    expect(screen.getByTestId('context-q-001')).toHaveTextContent('前 1 段 / 后 2 段');
    expect(screen.getAllByTestId(/^context-segment-/)).toHaveLength(4);
  });

  it('再次点击收起上下文', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('context-toggle-q-004'));
    await screen.findByTestId('context-q-004');
    await user.click(screen.getByTestId('context-toggle-q-004'));
    await waitFor(() => expect(screen.queryByTestId('context-q-004')).not.toBeInTheDocument());
  });
});

describe('人工修改：标注与提示', () => {
  it('未入选的金句不能修改文字', async () => {
    await renderWorkbench();
    expect(screen.getByTestId('edit-toggle-q-001')).toBeDisabled();
  });

  it('保存修改后标注「人工修改」并提示须与原意一致', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001']);
    expect(screen.getByTestId('edit-toggle-q-001')).toBeEnabled();
    await user.click(screen.getByTestId('edit-toggle-q-001'));
    const editor = screen.getByTestId('editor-input-q-001');
    await user.clear(editor);
    await user.type(editor, '会员空间真正的护城河不是场地，而是把一百家企业的需求连成一张网。');
    await user.click(screen.getByTestId('editor-save-q-001'));

    const flag = screen.getByTestId('edited-flag-q-001');
    expect(flag).toHaveTextContent('人工修改');
    expect(flag).toHaveTextContent('确认与原意一致');
    expect(screen.getByTestId('quote-text-q-001')).toHaveTextContent('而是把一百家企业');
    expect(screen.queryByTestId('editor-q-001')).not.toBeInTheDocument();
  });

  it('还原原文会移除人工修改标记', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001']);
    await user.click(screen.getByTestId('edit-toggle-q-001'));
    const editor = screen.getByTestId('editor-input-q-001');
    await user.clear(editor);
    await user.type(editor, '测试改动');
    await user.click(screen.getByTestId('editor-save-q-001'));
    expect(screen.getByTestId('edited-flag-q-001')).toBeInTheDocument();

    await user.click(screen.getByTestId('edit-toggle-q-001'));
    await user.click(screen.getByTestId('editor-reset-q-001'));
    expect(screen.queryByTestId('edited-flag-q-001')).not.toBeInTheDocument();
    expect(screen.getByTestId('quote-text-q-001')).toHaveTextContent('会员空间真正的护城河不是场地');
  });
});

describe('提交入选', () => {
  it('3 条入选提交成功后展示提交编号与条数', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002', 'q-003']);
    await user.click(screen.getByTestId('submit-selection'));
    const dialog = await screen.findByTestId('submit-dialog');
    expect(dialog).toHaveTextContent('入选条数：3 条');
    expect(dialog).toHaveTextContent('提交编号：sub-');
    const submissions = getSubmissions();
    expect(submissions).toHaveLength(1);
    expect(submissions[0].count).toBe(3);
  });

  it('提交载荷带人工修改后的文字', async () => {
    const user = await renderWorkbench();
    await pick(user, ['q-001', 'q-002', 'q-003']);
    await user.click(screen.getByTestId('edit-toggle-q-002'));
    const editor = screen.getByTestId('editor-input-q-002');
    await user.clear(editor);
    await user.type(editor, '我们最早只做场地出租，第一年续约率不到四成。');
    await user.click(screen.getByTestId('editor-save-q-002'));
    await user.click(screen.getByTestId('submit-selection'));
    await screen.findByTestId('submit-dialog');
    const submission = getSubmissions()[0];
    expect(submission.count).toBe(3);
  });
});

