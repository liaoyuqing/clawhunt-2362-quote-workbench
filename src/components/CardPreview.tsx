import type { CardTemplate } from '../lib/cardTemplates';
import type { QuoteTheme } from '../api/types';
import { THEME_LABELS } from '../api/types';

export interface PreviewQuote {
  text: string;
  speaker: string;
  theme: QuoteTheme;
}

export interface CardPreviewProps {
  quote: PreviewQuote | null;
  template: CardTemplate;
  watermark: boolean;
  projectTitle: string;
}

export function CardPreview({ quote, template, watermark, projectTitle }: CardPreviewProps) {
  return (
    <div
      className={`card-preview card-preview--${template.id}`}
      data-testid="preview-card"
      data-template={template.id}
      data-watermark={watermark ? 'true' : 'false'}
      style={{ background: template.background, color: template.foreground }}
    >
      <div className="card-brand" style={{ color: template.muted }}>
        会员空间平台 · 金句卡
      </div>
      <div className="card-theme" style={{ color: template.accent }}>
        {quote ? `# ${THEME_LABELS[quote.theme]}` : '# 待选择' }
      </div>
      <div className="card-quote-mark" style={{ color: template.accent }} aria-hidden="true">
        “
      </div>
      <p className="card-quote-text">
        {quote ? quote.text : '勾选左侧候选金句后，这里会实时渲染金句卡预览。'}
      </p>
      <div className="card-foot">
        <span className="card-speaker" style={{ borderColor: template.accent }}>
          {quote ? quote.speaker : '—'}
        </span>
        <span className="card-project" style={{ color: template.muted }}>
          {projectTitle}
        </span>
      </div>
      {watermark && (
        <div className="watermark-layer" data-testid="preview-watermark" aria-label="草稿水印">
          {Array.from({ length: 12 }).map((_, index) => (
            <span key={index} className="watermark-text">
              草稿
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

