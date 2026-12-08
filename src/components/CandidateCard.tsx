import { useEffect, useState } from 'react';
import { Button, Checkbox, Tag } from 'tdesign-react';
import type { QuoteCandidate, QuoteContext } from '../api/types';
import { THEME_LABELS } from '../api/types';
import { formatClock, formatInt, formatMs } from '../lib/format';
import type { PlaybackSnapshot } from '../lib/rangePlayer';
import { ContextTranscript } from './ContextTranscript';

export interface CandidateCardProps {
  quote: QuoteCandidate;
  selected: boolean;
  selectable: boolean;
  playing: boolean;
  playback: PlaybackSnapshot;
  context: QuoteContext | null;
  contextLoading: boolean;
  contextOpen: boolean;
  editOpen: boolean;
  editedText: string | null;
  onToggleSelect: () => void;
  onListen: () => void;
  onToggleContext: () => void;
  onToggleEdit: () => void;
  onSaveEdit: (text: string) => void;
  onResetEdit: () => void;
}

export function CandidateCard(props: CandidateCardProps) {
  const {
    quote,
    selected,
    selectable,
    playing,
    playback,
    context,
    contextLoading,
    contextOpen,
    editOpen,
    editedText,
  } = props;

  const [draft, setDraft] = useState(editedText ?? quote.text);

  useEffect(() => {
    if (editOpen) {
      setDraft(editedText ?? quote.text);
    }
  }, [editOpen, editedText, quote.text]);

  const edited = editedText !== null && editedText !== quote.text;
  const rangePercent = playing
    ? Math.min(100, Math.max(0, ((playback.positionMs - playback.startMs) / Math.max(1, playback.endMs - playback.startMs)) * 100))
    : 0;

  return (
    <article
      className={[
        'candidate',
        selected ? 'candidate--selected' : '',
        selectable ? '' : 'candidate--muted',
        playing ? 'candidate--playing' : '',
      ].join(' ')}
      data-testid={`candidate-${quote.id}`}
      data-quote-id={quote.id}
      data-selectable={selectable ? 'true' : 'false'}
      aria-disabled={selectable ? undefined : 'true'}
    >
      <div className="candidate-pick" data-testid={`pick-${quote.id}`} data-disabled={selectable ? 'false' : 'true'}>
        <Checkbox
          checked={selected}
          disabled={!selectable}
          onChange={() => props.onToggleSelect()}
          aria-label={`勾选金句 ${quote.id}`}
        />
      </div>
      <div className="candidate-main">
        <p className="candidate-text" data-testid={`quote-text-${quote.id}`}>
          {editedText ?? quote.text}
        </p>

        {edited && (
          <div className="edit-flag" data-testid={`edited-flag-${quote.id}`}>
            <Tag theme="warning" variant="light" size="small">人工修改</Tag>
            <span>修改后请确认与原意一致（仅建议改错别字与口语赘词）</span>
          </div>
        )}

        <div className="candidate-meta">
          <span className="candidate-speaker">{quote.speaker}</span>
          <Tag size="small" variant="light" className="theme-tag">
            {THEME_LABELS[quote.theme]}
          </Tag>
          {selected && (
            <Tag size="small" theme="success" variant="light">
              已入选
            </Tag>
          )}
          {!selectable && (
            <Tag size="small" theme="danger" variant="light" data-testid={`sensitive-tag-${quote.id}`}>
              {quote.sensitive === 'pending' ? '敏感待复核 · 不可入选' : '已剔除 · 不可入选'}
            </Tag>
          )}
          <span className="candidate-time" data-testid={`source-time-${quote.id}`}>
            原文时间 {formatClock(quote.sourceStartMs)}–{formatClock(quote.sourceEndMs)} · {quote.recordedAt}
          </span>
        </div>

        <p className="candidate-reason">
          <span className="reason-label">推荐理由</span>
          {quote.reason}
        </p>

        {!selectable && quote.sensitiveReason && (
          <p className="sensitive-note" data-testid={`sensitive-note-${quote.id}`}>
            {quote.sensitiveReason}；原声与上下文仍可查看，勾选已禁用。
          </p>
        )}

        <div className="candidate-actions">
          <Button
            size="small"
            variant="outline"
            theme={playing ? 'primary' : 'default'}
            onClick={props.onListen}
            data-testid={`listen-${quote.id}`}
          >
            {playing ? '停止原声' : '听原声'}
          </Button>
          <Button
            size="small"
            variant="text"
            onClick={props.onToggleContext}
            data-testid={`context-toggle-${quote.id}`}
          >
            {contextOpen ? '收起上下文' : '看上下文'}
          </Button>
          <Button
            size="small"
            variant="text"
            tag="button"
            disabled={!selected}
            onClick={props.onToggleEdit}
            data-testid={`edit-toggle-${quote.id}`}
            title={selected ? '修改入选金句的文字' : '勾选入选后才能修改文字'}
          >
            {editOpen ? '收起修改' : '修改文字'}
          </Button>
          <span className="candidate-range" data-testid={`source-range-${quote.id}`}>
            原声 {formatMs(quote.sourceStartMs)}–{formatMs(quote.sourceEndMs)}
          </span>
        </div>

        {playing && (
          <div className="range-player" data-testid={`range-player-${quote.id}`}>
            <div className="range-player-labels">
              <span>播放区间</span>
              <b>
                {formatInt(playback.startMs)} – {formatInt(playback.endMs)} ms
              </b>
              <span>播放头 {formatInt(playback.positionMs)} ms</span>
            </div>
            <div className="range-track">
              <div className="range-fill" style={{ width: `${rangePercent}%` }} />
              <div className="range-thumb" style={{ left: `${rangePercent}%` }} />
            </div>
            <div className="range-player-note">
              唯一允许的播放范围：起点 {formatInt(playback.startMs)} ms，终点 {formatInt(playback.endMs)} ms
            </div>
          </div>
        )}

        {contextOpen && (
          <div className="context-wrap">
            {contextLoading || !context ? (
              <p className="context-loading" data-testid={`context-loading-${quote.id}`}>
                正在加载前后各 2 段转写…
              </p>
            ) : (
              <ContextTranscript context={context} quoteId={quote.id} />
            )}
          </div>
        )}

        {editOpen && (
          <div className="editor" data-testid={`editor-${quote.id}`}>
            <label className="editor-label" htmlFor={`editor-input-${quote.id}`}>
              修改入选金句（轻微调整，勿改原意）
            </label>
            <textarea
              id={`editor-input-${quote.id}`}
              className="editor-input"
              data-testid={`editor-input-${quote.id}`}
              value={draft}
              rows={3}
              onChange={(event) => setDraft(event.target.value)}
            />
            <div className="editor-actions">
              <Button
                size="small"
                theme="primary"
                tag="button"
                onClick={() => props.onSaveEdit(draft)}
                disabled={draft.trim().length === 0}
                data-testid={`editor-save-${quote.id}`}
              >
                保存修改
              </Button>
              <Button
                size="small"
                variant="outline"
                onClick={() => props.onResetEdit()}
                data-testid={`editor-reset-${quote.id}`}
              >
                还原原文
              </Button>
              <span className="editor-hint">保存后标注「人工修改」，提交前须确认与原意一致。</span>
            </div>
            {draft.trim().length === 0 && <p className="editor-error">修改后文字不能为空。</p>}
          </div>
        )}
      </div>
    </article>
  );
}
