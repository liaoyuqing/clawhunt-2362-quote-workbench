import type { CardTemplate } from './cardTemplates';

export interface RenderCardInput {
  text: string;
  speaker: string;
  themeLabel: string;
  projectTitle: string;
}

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1440;

function fillBackground(ctx: CanvasRenderingContext2D, template: CardTemplate): void {
  if (template.background.startsWith('linear-gradient')) {
    const gradient = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
    gradient.addColorStop(0, '#1f2a63');
    gradient.addColorStop(0.52, '#43308f');
    gradient.addColorStop(1, '#1b6f8c');
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = template.background;
  }
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const char of Array.from(text)) {
    const next = current + char;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = char;
    } else {
      current = next;
    }
  }
  if (current.length > 0) {
    lines.push(current);
  }
  return lines;
}

export function drawQuoteCard(
  ctx: CanvasRenderingContext2D,
  input: RenderCardInput,
  template: CardTemplate,
): void {
  fillBackground(ctx, template);
  const fontFamily =
    '"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif';

  // 顶部品牌行
  ctx.fillStyle = template.muted;
  ctx.font = `500 30px ${fontFamily}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('会员空间平台 · 金句卡', 96, 128);

  ctx.strokeStyle = template.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(96, 168);
  ctx.lineTo(236, 168);
  ctx.stroke();

  // 主题标签
  ctx.fillStyle = template.accent;
  ctx.font = `600 30px ${fontFamily}`;
  ctx.fillText(`# ${input.themeLabel}`, 96, 232);

  // 引号
  ctx.fillStyle = template.accent;
  ctx.globalAlpha = 0.35;
  ctx.font = `700 220px Georgia, serif`;
  ctx.fillText('“', 76, 430);
  ctx.globalAlpha = 1;

  // 正文
  ctx.fillStyle = template.foreground;
  const fontSize = input.text.length > 46 ? 62 : 72;
  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  const lines = wrapText(ctx, input.text, CARD_WIDTH - 192);
  const lineHeight = Math.round(fontSize * 1.55);
  const startY = 500;
  lines.forEach((line, index) => {
    ctx.fillText(line, 96, startY + index * lineHeight);
  });

  // 底部说话人与项目
  const bottomY = CARD_HEIGHT - 210;
  ctx.fillStyle = template.accent;
  ctx.fillRect(96, bottomY - 66, 72, 4);
  ctx.fillStyle = template.foreground;
  ctx.font = `600 40px ${fontFamily}`;
  ctx.fillText(input.speaker, 96, bottomY);
  ctx.fillStyle = template.muted;
  ctx.font = `400 28px ${fontFamily}`;
  ctx.fillText(input.projectTitle, 96, bottomY + 56);

  if (template.id === 'paper') {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, CARD_HEIGHT - 26, CARD_WIDTH, 26);
  }
  if (template.id === 'midnight' || template.id === 'aurora') {
    ctx.strokeStyle = template.accent;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, CARD_WIDTH - 96, CARD_HEIGHT - 96);
    ctx.globalAlpha = 1;
  }
}

export async function renderQuoteCardToPng(input: RenderCardInput, template: CardTemplate): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前浏览器不支持 canvas 2d，无法渲染金句卡');
  }
  drawQuoteCard(ctx, input, template);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    throw new Error('金句卡 PNG 生成失败');
  }
  return new Uint8Array(await blob.arrayBuffer());
}

