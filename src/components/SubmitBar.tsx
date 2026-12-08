import { Button } from 'tdesign-react';
import { canSubmitSelection, MAX_SELECTED, selectionHint } from '../lib/selection';

export interface SubmitBarProps {
  selectedCount: number;
  submitting?: boolean;
  onSubmit: () => void;
}

export function SubmitBar({ selectedCount, submitting = false, onSubmit }: SubmitBarProps) {
  const canSubmit = canSubmitSelection(selectedCount);
  return (
    <div className="submit-bar" data-testid="submit-bar" data-can-submit={canSubmit ? 'true' : 'false'}>
      <div className="selection-summary">
        <span className="selection-count" data-testid="selection-count">
          已选 {selectedCount} / {MAX_SELECTED}
        </span>
        <span
          className={canSubmit ? 'selection-hint selection-hint--ok' : 'selection-hint selection-hint--warn'}
          data-testid="selection-hint"
        >
          {selectionHint(selectedCount)}
        </span>
      </div>
      <Button
        theme="primary"
        tag="button"
        disabled={!canSubmit}
        loading={submitting}
        onClick={onSubmit}
        data-testid="submit-selection"
      >
        提交入选
      </Button>
    </div>
  );
}
