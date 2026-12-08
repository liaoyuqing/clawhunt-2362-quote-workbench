import { describe, expect, it } from 'vitest';
import {
  approveProject,
  buildSelectionItems,
  configureMockApi,
  fetchQuoteContext,
  fetchQuoteWorkbench,
  getSubmissions,
  resetMockApi,
  submitSelection,
} from './mockApi';

configureMockApi({ latencyMs: 0 });

describe('接口桩：候选与上下文', () => {
  it('返回 8 条候选，其中 2 条被敏感标记', async () => {
    resetMockApi();
    const workbench = await fetchQuoteWorkbench('prj-2026-001');
    expect(workbench.candidates).toHaveLength(8);
    expect(workbench.candidates.filter((item) => item.sensitive === 'pending')).toHaveLength(1);
    expect(workbench.candidates.filter((item) => item.sensitive === 'remove')).toHaveLength(1);
    expect(workbench.reviewStatus).toBe('pending_review');
  });

  it('未知项目抛 PROJECT_NOT_FOUND', async () => {
    resetMockApi();
    await expect(fetchQuoteWorkbench('prj-unknown')).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' });
  });

  it('上下文默认前后各 2 段', async () => {
    resetMockApi();
    const context = await fetchQuoteContext('prj-2026-001', 'q-004');
    expect(context.focusSegmentId).toBe('seg-08');
    expect(context.segments).toHaveLength(5);
    expect(context.beforeCount).toBe(2);
    expect(context.afterCount).toBe(2);
    expect(context.segments[2].id).toBe('seg-08');
  });

  it('列表首条只有 1 段前置上下文时如实返回', async () => {
    resetMockApi();
    const context = await fetchQuoteContext('prj-2026-001', 'q-001');
    expect(context.beforeCount).toBe(1);
    expect(context.afterCount).toBe(2);
    expect(context.segments).toHaveLength(4);
  });
});

describe('接口桩：提交与审核', () => {
  it('少于 3 条提交被拒绝', async () => {
    resetMockApi();
    await expect(
      submitSelection({
        projectId: 'prj-2026-001',
        items: [{ quoteId: 'q-001', text: 'a', edited: false, speaker: '林知远' }],
      }),
    ).rejects.toMatchObject({ code: 'SELECTION_SIZE_INVALID' });
  });

  it('3 条提交返回提交编号并入库', async () => {
    resetMockApi();
    const result = await submitSelection({
      projectId: 'prj-2026-001',
      items: ['q-001', 'q-002', 'q-003'].map((id) => ({ quoteId: id, text: 'x', edited: false, speaker: '林知远' })),
    });
    expect(result.status).toBe('submitted');
    expect(result.count).toBe(3);
    expect(result.submissionId).toMatch(/^sub-/);
    expect(getSubmissions()).toHaveLength(1);
  });

  it('审核通过后再次拉取即为 approved', async () => {
    resetMockApi();
    await approveProject('prj-2026-001');
    const workbench = await fetchQuoteWorkbench('prj-2026-001');
    expect(workbench.reviewStatus).toBe('approved');
  });
});

describe('提交载荷构造', () => {
  it('带人工修改的条目 edited=true', async () => {
    resetMockApi();
    const workbench = await fetchQuoteWorkbench('prj-2026-001');
    const items = buildSelectionItems(workbench, ['q-001', 'q-002'], { 'q-002': '改过的句子' });
    expect(items[0]).toMatchObject({ quoteId: 'q-001', edited: false, speaker: '林知远' });
    expect(items[1]).toMatchObject({ quoteId: 'q-002', text: '改过的句子', edited: true });
  });
});

