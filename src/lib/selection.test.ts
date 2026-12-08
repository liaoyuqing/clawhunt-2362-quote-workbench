import { describe, expect, it } from 'vitest';
import {
  applyQuoteEdit,
  canSubmitSelection,
  isSelectable,
  MAX_SELECTED,
  MIN_SELECTED,
  sanitizeSelection,
  selectionHint,
  toggleSelection,
} from './selection';

describe('AC1 入选数量判据', () => {
  it('少于 3 条不可提交', () => {
    expect(canSubmitSelection(0)).toBe(false);
    expect(canSubmitSelection(1)).toBe(false);
    expect(canSubmitSelection(2)).toBe(false);
  });

  it('3–5 条可提交', () => {
    expect(canSubmitSelection(3)).toBe(true);
    expect(canSubmitSelection(4)).toBe(true);
    expect(canSubmitSelection(5)).toBe(true);
  });

  it('多于 5 条不可提交', () => {
    expect(canSubmitSelection(6)).toBe(false);
    expect(canSubmitSelection(7)).toBe(false);
  });

  it('边界值正好是 3 与 5', () => {
    expect(MIN_SELECTED).toBe(3);
    expect(MAX_SELECTED).toBe(5);
    const table = Array.from({ length: 8 }, (_, count) => canSubmitSelection(count));
    expect(table).toEqual([false, false, false, true, true, true, false, false]);
  });

  it('非整数或异常计数一律不可提交', () => {
    expect(canSubmitSelection(Number.NaN)).toBe(false);
    expect(canSubmitSelection(3.5)).toBe(false);
  });
});

describe('勾选状态机', () => {
  it('勾选与取消勾选', () => {
    expect(toggleSelection([], 'q-001')).toEqual({ ids: ['q-001'], rejectedByLimit: false });
    expect(toggleSelection(['q-001', 'q-002'], 'q-001')).toEqual({ ids: ['q-002'], rejectedByLimit: false });
  });

  it('第 6 条被上限拒绝，已有选择保持不变', () => {
    const current = ['q-001', 'q-002', 'q-003', 'q-004', 'q-006'];
    const result = toggleSelection(current, 'q-008');
    expect(result.rejectedByLimit).toBe(true);
    expect(result.ids).toHaveLength(5);
    expect(result.ids).not.toContain('q-008');
  });

  it('已满 5 条时仍可取消', () => {
    const current = ['q-001', 'q-002', 'q-003', 'q-004', 'q-006'];
    const result = toggleSelection(current, 'q-003');
    expect(result.rejectedByLimit).toBe(false);
    expect(result.ids).toHaveLength(4);
  });
});

describe('敏感标记', () => {
  it('pending 与 remove 都不可选', () => {
    expect(isSelectable('ok')).toBe(true);
    expect(isSelectable('pending')).toBe(false);
    expect(isSelectable('remove')).toBe(false);
  });

  it('提交前剔除混入的不可选 id', () => {
    const selectable = new Set(['q-001', 'q-002']);
    expect(sanitizeSelection(['q-001', 'q-005', 'q-002', 'q-007'], selectable)).toEqual(['q-001', 'q-002']);
  });
});

describe('人工修改', () => {
  it('文字不同则标记 modified', () => {
    const result = applyQuoteEdit('我们最早只做场地出租。', '我们最早只做场地出租业务。');
    expect(result.edited).toBe(true);
    expect(result.text).toBe('我们最早只做场地出租业务。');
  });

  it('只去首尾空白不算人工修改', () => {
    const original = '会员空间真正的护城河不是场地。';
    expect(applyQuoteEdit(original, '  会员空间真正的护城河不是场地。  ')).toEqual({ text: original, edited: false });
  });

  it('空输入回退原句', () => {
    expect(applyQuoteEdit('原句', '   ')).toEqual({ text: '原句', edited: false });
  });
});

describe('数量提示', () => {
  it('不足、超出、达标三种提示', () => {
    expect(selectionHint(2)).toContain('还需再选 1 条');
    expect(selectionHint(6)).toContain('超出上限 1 条');
    expect(selectionHint(4)).toContain('已满足入选数量');
  });
});

