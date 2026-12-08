import { Radio } from 'tdesign-react';
import { CARD_TEMPLATES, type CardTemplateId } from '../lib/cardTemplates';

export interface TemplatePickerProps {
  value: CardTemplateId;
  onChange: (value: CardTemplateId) => void;
}

export function TemplatePicker({ value, onChange }: TemplatePickerProps) {
  return (
    <div className="template-picker">
      <div className="panel-title">
        <span>金句卡模板</span>
        <span className="panel-sub">4 个模板 · 选择后实时预览</span>
      </div>
      <Radio.Group
        className="template-group"
        value={value}
        onChange={(next) => onChange(next as CardTemplateId)}
      >
        {CARD_TEMPLATES.map((template) => (
          <Radio key={template.id} value={template.id} className="template-option">
            <span className="template-swatch-row" aria-hidden="true">
              {template.swatches.map((color) => (
                <i key={color} className="template-swatch" style={{ background: color }} />
              ))}
            </span>
            <span className="template-name">{template.name}</span>
            <span className="template-caption">{template.caption}</span>
          </Radio>
        ))}
      </Radio.Group>
    </div>
  );
}

