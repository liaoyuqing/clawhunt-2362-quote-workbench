export type CardTemplateId = 'editorial' | 'midnight' | 'paper' | 'aurora';

export interface CardTemplate {
  id: CardTemplateId;
  name: string;
  caption: string;
  background: string;
  foreground: string;
  accent: string;
  muted: string;
  swatches: string[];
}

export const CARD_TEMPLATES: CardTemplate[] = [
  {
    id: 'editorial',
    name: '留白金句',
    caption: '暖白纸感 · 适合观点与反思',
    background: '#fbf7ef',
    foreground: '#2b2a26',
    accent: '#b07a2a',
    muted: '#8a8272',
    swatches: ['#fbf7ef', '#b07a2a', '#2b2a26'],
  },
  {
    id: 'midnight',
    name: '午夜深蓝',
    caption: '深色底 · 适合经历叙事',
    background: '#111c34',
    foreground: '#f2f5ff',
    accent: '#6ea8ff',
    muted: '#93a3c4',
    swatches: ['#111c34', '#6ea8ff', '#f2f5ff'],
  },
  {
    id: 'paper',
    name: '便签手记',
    caption: '便签质感 · 适合方法与清单',
    background: '#fff6c9',
    foreground: '#3d3520',
    accent: '#c2641f',
    muted: '#8b7b4d',
    swatches: ['#fff6c9', '#c2641f', '#3d3520'],
  },
  {
    id: 'aurora',
    name: '极光渐变',
    caption: '冷色渐变 · 适合封面传播',
    background: 'linear-gradient(140deg, #1f2a63 0%, #43308f 52%, #1b6f8c 100%)',
    foreground: '#f7f9ff',
    accent: '#8ff0d6',
    muted: '#bcd0f2',
    swatches: ['#43308f', '#1b6f8c', '#8ff0d6'],
  },
];

export function getTemplate(id: CardTemplateId): CardTemplate {
  const found = CARD_TEMPLATES.find((item) => item.id === id);
  if (!found) {
    throw new Error(`未知模板：${id}`);
  }
  return found;
}

