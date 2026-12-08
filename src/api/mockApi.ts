import type {
  ApproveResult,
  QuoteContext,
  QuoteWorkbench,
  SelectionItem,
  SubmitSelectionPayload,
  SubmitSelectionResult,
} from './types';
import { buildMockWorkbench, MOCK_PROJECT_ID } from '../mocks/fixtures';

/** 接口桩：本页所有数据都从这里来，接真实后端时只替换本文件的 4 个函数。 */

let latencyMs = 240;

export function configureMockApi(options: { latencyMs?: number }): void {
  if (typeof options.latencyMs === 'number') {
    latencyMs = options.latencyMs;
  }
}

export function getMockLatency(): number {
  return latencyMs;
}

const approvedProjects = new Set<string>();
const submissions: SubmitSelectionResult[] = [];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function resetMockApi(): void {
  approvedProjects.clear();
  submissions.length = 0;
}

/** GET /api/v1/ip/projects/{id}/quotes 的接口桩 */
export async function fetchQuoteWorkbench(projectId: string): Promise<QuoteWorkbench> {
  await delay(latencyMs);
  if (projectId !== MOCK_PROJECT_ID) {
    throw new QuoteApiError('PROJECT_NOT_FOUND', `未找到项目：${projectId}`);
  }
  const reviewStatus = approvedProjects.has(projectId) ? 'approved' : 'pending_review';
  return buildMockWorkbench(projectId, reviewStatus);
}

/** GET /api/v1/ip/projects/{id}/quotes/{quoteId}/context?before=2&after=2 的接口桩 */
export async function fetchQuoteContext(projectId: string, quoteId: string, radius = 2): Promise<QuoteContext> {
  await delay(Math.min(latencyMs, 160));
  const workbench = buildMockWorkbench(projectId);
  const quote = workbench.candidates.find((item) => item.id === quoteId);
  if (!quote) {
    throw new QuoteApiError('QUOTE_NOT_FOUND', `未找到金句：${quoteId}`);
  }
  const focusIndex = workbench.transcript.findIndex((segment) => segment.id === quote.segmentId);
  const from = Math.max(0, focusIndex - radius);
  const to = Math.min(workbench.transcript.length, focusIndex + radius + 1);
  return {
    quoteId,
    focusSegmentId: quote.segmentId,
    segments: workbench.transcript.slice(from, to).map((segment) => ({ ...segment })),
    beforeCount: focusIndex - from,
    afterCount: to - focusIndex - 1,
  };
}

/** POST /api/v1/ip/projects/{id}/quotes/selection 的接口桩 */
export async function submitSelection(payload: SubmitSelectionPayload): Promise<SubmitSelectionResult> {
  await delay(latencyMs);
  if (payload.items.length < 3 || payload.items.length > 5) {
    throw new QuoteApiError('SELECTION_SIZE_INVALID', '入选金句数量必须为 3–5 条');
  }
  const result: SubmitSelectionResult = {
    submissionId: `sub-${Date.now().toString(36)}-${payload.items.length}`,
    projectId: payload.projectId,
    count: payload.items.length,
    submittedAt: new Date().toISOString(),
    status: 'submitted',
  };
  submissions.push(result);
  return result;
}

/** POST /api/v1/ip/projects/{id}/review/approve 的接口桩（演示用） */
export async function approveProject(projectId: string): Promise<ApproveResult> {
  await delay(latencyMs);
  approvedProjects.add(projectId);
  return { projectId, reviewStatus: 'approved', approvedAt: new Date().toISOString() };
}

export function getSubmissions(): SubmitSelectionResult[] {
  return submissions.slice();
}

export function buildSelectionItems(
  workbench: QuoteWorkbench,
  selectedIds: string[],
  editedTexts: Record<string, string>,
): SelectionItem[] {
  return selectedIds.map((id) => {
    const quote = workbench.candidates.find((item) => item.id === id);
    if (!quote) {
      throw new QuoteApiError('QUOTE_NOT_FOUND', `未找到金句：${id}`);
    }
    const text = editedTexts[id] ?? quote.text;
    return { quoteId: id, text, edited: text !== quote.text, speaker: quote.speaker };
  });
}

export class QuoteApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'QuoteApiError';
  }
}

