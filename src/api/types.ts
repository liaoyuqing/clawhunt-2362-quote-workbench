export type QuoteTheme = 'opinion' | 'experience' | 'method' | 'reflection';

export type SensitiveFlag = 'ok' | 'pending' | 'remove';

export type ReviewStatus = 'pending_review' | 'approved';

export interface TranscriptSegment {
  id: string;
  startMs: number;
  endMs: number;
  speaker: string;
  text: string;
}

export interface QuoteCandidate {
  id: string;
  projectId: string;
  text: string;
  speaker: string;
  theme: QuoteTheme;
  reason: string;
  /** 原声片段起点（毫秒），用于「听原声」区间播放 */
  sourceStartMs: number;
  /** 原声片段终点（毫秒），播放到此必须停止 */
  sourceEndMs: number;
  /** 金句所属转写段落 id，用于「看上下文」 */
  segmentId: string;
  /** 原文时间（录制日期与时间点），仅展示 */
  recordedAt: string;
  sensitive: SensitiveFlag;
  sensitiveReason?: string;
}

export interface QuoteWorkbench {
  projectId: string;
  projectTitle: string;
  episodeTitle: string;
  recordedAt: string;
  audioUrl: string;
  audioDurationMs: number;
  reviewStatus: ReviewStatus;
  candidates: QuoteCandidate[];
  transcript: TranscriptSegment[];
}

export interface QuoteContext {
  quoteId: string;
  focusSegmentId: string;
  segments: TranscriptSegment[];
  beforeCount: number;
  afterCount: number;
}

export interface SelectionItem {
  quoteId: string;
  text: string;
  edited: boolean;
  speaker: string;
}

export interface SubmitSelectionPayload {
  projectId: string;
  items: SelectionItem[];
}

export interface SubmitSelectionResult {
  submissionId: string;
  projectId: string;
  count: number;
  submittedAt: string;
  status: 'submitted';
}

export interface ApproveResult {
  projectId: string;
  reviewStatus: ReviewStatus;
  approvedAt: string;
}

export const THEME_LABELS: Record<QuoteTheme, string> = {
  opinion: '观点',
  experience: '经历',
  method: '方法',
  reflection: '反思',
};

export const SENSITIVE_LABELS: Record<SensitiveFlag, string> = {
  ok: '正常',
  pending: '敏感待复核',
  remove: '已剔除',
};

