import type { SensitiveFlag } from '../api/types';

/** 入选数量下限：少于 3 条不允许提交 */
export const MIN_SELECTED = 3;
/** 入选数量上限：多于 5 条不允许提交 */
export const MAX_SELECTED = 5;

export const SELECTABLE_SENSITIVE: SensitiveFlag = 'ok';

/** 只有未被敏感规则标记的句子可选 */
export function isSelectable(sensitive: SensitiveFlag): boolean {
  return sensitive === SELECTABLE_SENSITIVE;
}

/** AC1 的唯一判据：3 <= 已选 <= 5 */
export function canSubmitSelection(count: number): boolean {
  return Number.isInteger(count) && count >= MIN_SELECTED && count <= MAX_SELECTED;
}

export function selectionHint(count: number): string {
  if (count < MIN_SELECTED) {
    return `还需再选 ${MIN_SELECTED - count} 条（当前 ${count} 条，至少 ${MIN_SELECTED} 条）`;
  }
  if (count > MAX_SELECTED) {
    return `超出上限 ${count - MAX_SELECTED} 条（当前 ${count} 条，最多 ${MAX_SELECTED} 条）`;
  }
  return `已满足入选数量（当前 ${count} 条，允许 ${MIN_SELECTED}–${MAX_SELECTED} 条）`;
}

export interface ToggleResult {
  ids: string[];
  /** true 表示因为超过上限被拒绝，调用方可据此提示 */
  rejectedByLimit: boolean;
}

/** 勾选/取消勾选；超过上限时拒绝新增，但不影响取消 */
export function toggleSelection(current: string[], id: string, max = MAX_SELECTED): ToggleResult {
  if (current.includes(id)) {
    return { ids: current.filter((item) => item !== id), rejectedByLimit: false };
  }
  if (current.length >= max) {
    return { ids: current, rejectedByLimit: true };
  }
  return { ids: [...current, id], rejectedByLimit: false };
}

/** 提交前剔除不可选（被敏感标记）的句子，防御脏状态 */
export function sanitizeSelection(ids: string[], selectableIds: ReadonlySet<string>): string[] {
  return ids.filter((id) => selectableIds.has(id));
}

export interface EditResult {
  text: string;
  edited: boolean;
}

/** 轻微文字修改：只去首尾空白，同原文一致则不算人工修改 */
export function applyQuoteEdit(original: string, draft: string): EditResult {
  const text = draft.trim();
  return { text: text.length > 0 ? text : original, edited: text.length > 0 && text !== original.trim() };
}

