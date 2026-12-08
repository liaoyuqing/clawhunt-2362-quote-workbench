import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { CARD_TEMPLATES } from './cardTemplates';
import {
  archiveFileName,
  buildQuoteArchive,
  cardFileName,
  safeFilePart,
  toArchiveItems,
} from './quoteArchive';

const template = CARD_TEMPLATES[1];

async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe('批量渲染打包', () => {
  it('三条金句生成三个 PNG 与一份 manifest', async () => {
    const calls: string[] = [];
    const result = await buildQuoteArchive({
      projectId: 'prj-2026-001',
      items: [
        { index: 0, quoteId: 'q-001', speaker: '林知远', text: '甲' },
        { index: 1, quoteId: 'q-003', speaker: '林知远', text: '乙' },
        { index: 2, quoteId: 'q-006', speaker: '主持 人', text: '丙' },
      ],
      template,
      projectTitle: '会员空间平台 · 个人 IP 内容助手',
      renderPng: (item) => {
        calls.push(item.quoteId);
        return Promise.resolve(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
      },
      generatedAt: new Date(2026, 11, 8, 9, 30),
    });

    expect(calls).toEqual(['q-001', 'q-003', 'q-006']);
    expect(result.entries).toEqual(['01-林知远-q-001.png', '02-林知远-q-003.png', '03-主持-人-q-006.png']);
    expect(result.fileName).toBe('quote-cards-prj-2026-001-20261208-0930.zip');

    const zip = await JSZip.loadAsync(await blobToArrayBuffer(result.blob));
    const names = Object.keys(zip.files).sort();
    expect(names).toEqual([...result.entries, 'manifest.json'].sort());
    const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
    expect(manifest.template).toBe(template.name);
    expect(manifest.cards).toHaveLength(3);
    expect(manifest.cards[1]).toMatchObject({ file: '02-林知远-q-003.png', quoteId: 'q-003' });
  });

  it('空列表拒绝打包', async () => {
    await expect(
      buildQuoteArchive({
        projectId: 'p',
        items: [],
        template,
        projectTitle: 't',
        renderPng: () => Promise.resolve(new Uint8Array()),
      }),
    ).rejects.toThrow('没有可渲染的金句');
  });
});

describe('文件名卫生', () => {
  it('去掉路径分隔符与空白', () => {
    expect(safeFilePart('林知远 / 主持 人')).toBe('林知远-主持-人');
    expect(safeFilePart('a\\b:c*d?e"f<g>h|i')).toBe('a-b-c-d-e-f-g-h-i');
  });

  it('序号补零并带说话人', () => {
    expect(cardFileName({ index: 9, quoteId: 'q-010', speaker: '林知远', text: '' })).toBe('10-林知远-q-010.png');
  });

  it('归档名带项目与时间戳', () => {
    expect(archiveFileName('prj-2026-001', new Date(2026, 0, 2, 3, 4))).toBe('quote-cards-prj-2026-001-20260102-0304.zip');
  });

  it('selection 转归档条目保留说话人', () => {
    const items = toArchiveItems([
      { quoteId: 'q-001', text: '甲', edited: false, speaker: '林知远' },
      { quoteId: 'q-002', text: '乙', edited: true, speaker: '周雨桐' },
    ]);
    expect(items.map((item) => item.speaker)).toEqual(['林知远', '周雨桐']);
    expect(items[1].index).toBe(1);
  });
});

