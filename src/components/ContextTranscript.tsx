import type { QuoteContext } from '../api/types';
import { formatClock } from '../lib/format';

export interface ContextTranscriptProps {
  context: QuoteContext;
  quoteId: string;
}

export function ContextTranscript({ context, quoteId }: ContextTranscriptProps) {
  return (
    <div className="context-panel" data-testid={`context-${quoteId}`}>
      <div className="context-head">
        <span className="context-title">上下文转写</span>
        <span className="context-count">
          {`前 ${context.beforeCount} 段 / 后 ${context.afterCount} 段`}
        </span>
      </div>
      <ol className="context-list">
        {context.segments.map((segment) => {
          const focused = segment.id === context.focusSegmentId;
          return (
            <li
              key={segment.id}
              className={focused ? 'context-item context-item--focus' : 'context-item'}
              data-testid={`context-segment-${segment.id}`}
            >
              <div className="context-meta">
                <span className="context-time">
                  {formatClock(segment.startMs)}–{formatClock(segment.endMs)}
                </span>
                <span className="context-speaker">{segment.speaker}</span>
                {focused && <span className="context-flag">金句所在段</span>}
              </div>
              <p className="context-text">{segment.text}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

