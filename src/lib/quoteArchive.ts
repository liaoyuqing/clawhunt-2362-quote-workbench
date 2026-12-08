import JSZip from 'jszip';
import type { CardTemplate } from './cardTemplates';
import type { SelectionItem } from '../api/types';

export interface ArchiveItem {
  index: number;
  quoteId: string;
  speaker: string;
  text: string;
}

export interface ArchiveInput {
  projectId: string;
  items: ArchiveItem[];
  template: CardTemplate;
  /** 注入 PNG 渲染器：浏览器用 canvas，单测用假实现 */
  renderPng: (item: ArchiveItem, template: CardTemplate) => Promise<Uint8Array>;
  projectTitle: string;
  generatedAt?: Date;
}

export interface ArchiveResult {
  blob: Blob;
  fileName: string;
  entries: string[];
}

/** 文件名只保留安全字符，避免 zip 内出现路径分隔符 */
export function safeFilePart(value: string): string {
  return value
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24) || 'quote';
}

export function archiveFileName(projectId: string, generatedAt = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${generatedAt.getFullYear()}${pad(generatedAt.getMonth() + 1)}${pad(generatedAt.getDate())}-${pad(generatedAt.getHours())}${pad(generatedAt.getMinutes())}`;
  return `quote-cards-${safeFilePart(projectId)}-${stamp}.zip`;
}

export function cardFileName(item: ArchiveItem): string {
  return `${String(item.index + 1).padStart(2, '0')}-${safeFilePart(item.speaker)}-${safeFilePart(item.quoteId)}.png`;
}

export function toArchiveItems(items: SelectionItem[]): ArchiveItem[] {
  return items.map((item, index) => ({
    index,
    quoteId: item.quoteId,
    speaker: item.speaker,
    text: item.text,
  }));
}

export async function buildQuoteArchive(input: ArchiveInput): Promise<ArchiveResult> {
  if (input.items.length === 0) {
    throw new Error('没有可渲染的金句');
  }
  const zip = new JSZip();
  const entries: string[] = [];
  for (const item of input.items) {
    const png = await input.renderPng(item, input.template);
    const name = cardFileName(item);
    zip.file(name, png);
    entries.push(name);
  }
  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        project: input.projectTitle,
        template: input.template.name,
        generatedAt: (input.generatedAt ?? new Date()).toISOString(),
        cards: input.items.map((item, index) => ({
          file: cardFileName(item),
          quoteId: item.quoteId,
          speaker: item.speaker,
          index,
        })),
      },
      null,
      2,
    ),
  );
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { blob, fileName: archiveFileName(input.projectId, input.generatedAt), entries };
}

