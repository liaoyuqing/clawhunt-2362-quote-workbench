import { describe, expect, it } from 'vitest';
import { parseProjectId } from './App';

describe('页面路由', () => {
  it('解析 /workbench/ip/projects/{id}/quotes', () => {
    expect(parseProjectId('/workbench/ip/projects/prj-2026-001/quotes')).toBe('prj-2026-001');
    expect(parseProjectId('/workbench/ip/projects/prj-2026-001/quotes/')).toBe('prj-2026-001');
    expect(parseProjectId('/workbench/ip/projects/prj%2D2026%2D001/quotes')).toBe('prj-2026-001');
  });

  it('其他路径返回 null', () => {
    expect(parseProjectId('/')).toBeNull();
    expect(parseProjectId('/workbench/ip/projects/prj-2026-001')).toBeNull();
    expect(parseProjectId('/workbench/ip/projects//quotes')).toBeNull();
  });
});

