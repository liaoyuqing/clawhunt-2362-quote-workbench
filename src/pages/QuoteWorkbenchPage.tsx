import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Dialog, Loading, Tag } from 'tdesign-react';
import type { QuoteCandidate, QuoteContext, QuoteWorkbench, SubmitSelectionResult } from '../api/types';
import {
  approveProject,
  buildSelectionItems,
  fetchQuoteContext,
  fetchQuoteWorkbench,
  QuoteApiError,
  submitSelection,
} from '../api/mockApi';
import { CandidateCard } from '../components/CandidateCard';
import { CardPreview } from '../components/CardPreview';
import { PlaybackMonitor } from '../components/PlaybackMonitor';
import { SubmitBar } from '../components/SubmitBar';
import { TemplatePicker } from '../components/TemplatePicker';
import { CARD_TEMPLATES, getTemplate, type CardTemplateId } from '../lib/cardTemplates';
import { renderQuoteCardToPng } from '../lib/canvasCard';
import { downloadBlob } from '../lib/download';
import { buildQuoteArchive, type ArchiveItem } from '../lib/quoteArchive';
import { IDLE_SNAPSHOT, RangePlaybackController, type PlaybackLogEntry, type PlaybackSnapshot } from '../lib/rangePlayer';
import {
  applyQuoteEdit,
  canSubmitSelection,
  isSelectable,
  MAX_SELECTED,
  MIN_SELECTED,
  selectionHint,
  toggleSelection,
} from '../lib/selection';

export interface QuoteWorkbenchPageProps {
  projectId: string;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: QuoteWorkbench }
  | { status: 'error'; message: string };

interface Notice {
  kind: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

function errorMessage(error: unknown): string {
  if (error instanceof QuoteApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export function QuoteWorkbenchPage({ projectId }: QuoteWorkbenchPageProps) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editedTexts, setEditedTexts] = useState<Record<string, string>>({});
  const [editOpenId, setEditOpenId] = useState<string | null>(null);
  const [contexts, setContexts] = useState<Record<string, QuoteContext>>({});
  const [contextOpenId, setContextOpenId] = useState<string | null>(null);
  const [contextLoadingId, setContextLoadingId] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState<CardTemplateId>('editorial');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlaybackSnapshot>(IDLE_SNAPSHOT);
  const [logs, setLogs] = useState<PlaybackLogEntry[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitSelectionResult | null>(null);
  const [rendering, setRendering] = useState(false);
  const [zipInfo, setZipInfo] = useState<{ fileName: string; count: number } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const controllerRef = useRef<RangePlaybackController | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: 'loading' });
    setSelectedIds([]);
    setEditedTexts({});
    setContexts({});
    setContextOpenId(null);
    setPreviewId(null);
    fetchQuoteWorkbench(projectId)
      .then((data) => {
        if (!cancelled) {
          setLoad({ status: 'ready', data });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoad({ status: 'error', message: errorMessage(error) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // 音频元素只在数据就绪后渲染，控制器需要等它挂载后再绑定
  const audioReady = load.status === 'ready';

  // 区间播放器：播放头由 60ms 轮询驱动，超出 [startMs, endMs] 立即夹紧
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return undefined;
    }
    const controller = new RangePlaybackController(audio, setPlayer, (entry) => {
      setLogs((previous) => {
        const next = [...previous, entry].slice(-20);
        if (typeof window !== 'undefined') {
          window.__quotePlaybackLog = next;
        }
        return next;
      });
    });
    controllerRef.current = controller;
    const timer = window.setInterval(() => {
      if (controller.getState().status === 'playing') {
        controller.tick();
      }
    }, 60);
    return () => {
      window.clearInterval(timer);
      controller.stop();
      controllerRef.current = null;
    };
  }, [audioReady]);

  const data = load.status === 'ready' ? load.data : null;
  const candidates = data?.candidates ?? [];

  const selectableCount = useMemo(
    () => candidates.filter((quote) => isSelectable(quote.sensitive)).length,
    [candidates],
  );
  const sensitiveCount = candidates.length - selectableCount;
  const selectedCount = selectedIds.length;
  const approved = data?.reviewStatus === 'approved';

  const previewQuote = useMemo<QuoteCandidate | null>(() => {
    if (previewId) {
      const found = candidates.find((quote) => quote.id === previewId);
      if (found) {
        return found;
      }
    }
    const lastSelected = selectedIds[selectedIds.length - 1];
    return candidates.find((quote) => quote.id === lastSelected) ?? null;
  }, [candidates, previewId, selectedIds]);

  const handleToggleSelect = useCallback(
    (quote: QuoteCandidate) => {
      if (!isSelectable(quote.sensitive)) {
        setNotice({
          kind: 'warning',
          text: `「${quote.id}」被敏感规则标记（${quote.sensitive === 'pending' ? '敏感待复核' : '已剔除'}），不能入选。`,
        });
        return;
      }
      const result = toggleSelection(selectedIds, quote.id);
      if (result.rejectedByLimit) {
        setNotice({ kind: 'warning', text: `最多选择 ${MAX_SELECTED} 条，请先取消一条再选。` });
        return;
      }
      const nowSelected = result.ids.includes(quote.id);
      setSelectedIds(result.ids);
      if (nowSelected) {
        setPreviewId(quote.id);
      } else {
        setEditedTexts((previous) => {
          const next = { ...previous };
          delete next[quote.id];
          return next;
        });
        setEditOpenId((current) => (current === quote.id ? null : current));
        setPreviewId((current) => {
          if (current !== quote.id) {
            return current;
          }
          return result.ids[result.ids.length - 1] ?? null;
        });
      }
    },
    [selectedIds],
  );

  const handleListen = useCallback(
    (quote: QuoteCandidate) => {
      const controller = controllerRef.current;
      if (!controller || !data) {
        return;
      }
      try {
        controller.play({
          quoteId: quote.id,
          startMs: quote.sourceStartMs,
          endMs: quote.sourceEndMs,
          audioUrl: data.audioUrl,
        });
      } catch (error) {
        setNotice({ kind: 'error', text: errorMessage(error) });
      }
    },
    [data],
  );

  const handleToggleContext = useCallback(
    async (quote: QuoteCandidate) => {
      if (contextOpenId === quote.id) {
        setContextOpenId(null);
        return;
      }
      setContextOpenId(quote.id);
      if (contexts[quote.id]) {
        return;
      }
      setContextLoadingId(quote.id);
      try {
        const context = await fetchQuoteContext(projectId, quote.id);
        setContexts((previous) => ({ ...previous, [quote.id]: context }));
      } catch (error) {
        setNotice({ kind: 'error', text: `上下文加载失败：${errorMessage(error)}` });
        setContextOpenId(null);
      } finally {
        setContextLoadingId(null);
      }
    },
    [contextOpenId, contexts, projectId],
  );

  const handleSaveEdit = useCallback((quote: QuoteCandidate, draft: string) => {
    const result = applyQuoteEdit(quote.text, draft);
    setEditedTexts((previous) => {
      const next = { ...previous };
      if (result.edited) {
        next[quote.id] = result.text;
      } else {
        delete next[quote.id];
      }
      return next;
    });
    setEditOpenId(null);
    setNotice({
      kind: 'info',
      text: result.edited ? '已保存人工修改，请在提交前确认与原意一致。' : '修改与原句一致，未标注人工修改。',
    });
  }, []);

  const handleResetEdit = useCallback((quote: QuoteCandidate) => {
    setEditedTexts((previous) => {
      const next = { ...previous };
      delete next[quote.id];
      return next;
    });
    setEditOpenId(null);
    setNotice({ kind: 'info', text: '已还原为原句。' });
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!data) {
      return;
    }
    if (!canSubmitSelection(selectedIds.length)) {
      setNotice({ kind: 'warning', text: selectionHint(selectedIds.length) });
      return;
    }
    setSubmitting(true);
    try {
      const items = buildSelectionItems(data, selectedIds, editedTexts);
      const result = await submitSelection({ projectId, items });
      setSubmitResult(result);
      setNotice({ kind: 'success', text: `已提交 ${result.count} 条入选金句` });
    } catch (error) {
      setNotice({ kind: 'error', text: `提交失败：${errorMessage(error)}` });
    } finally {
      setSubmitting(false);
    }
  }, [data, editedTexts, projectId, selectedIds]);

  const handleApprove = useCallback(async () => {
    setSubmitting(true);
    try {
      const result = await approveProject(projectId);
      setLoad((previous) =>
        previous.status === 'ready'
          ? { status: 'ready', data: { ...previous.data, reviewStatus: result.reviewStatus } }
          : previous,
      );
      setNotice({ kind: 'success', text: '审核已通过，草稿水印移除，可批量渲染下载 PNG。' });
    } catch (error) {
      setNotice({ kind: 'error', text: `审核操作失败：${errorMessage(error)}` });
    } finally {
      setSubmitting(false);
    }
  }, [projectId]);

  const handleBatchDownload = useCallback(async () => {
    if (!data) {
      return;
    }
    if (!canSubmitSelection(selectedIds.length)) {
      setNotice({ kind: 'warning', text: '请先勾选 3–5 条入选金句，再批量渲染。' });
      return;
    }
    const template = getTemplate(templateId);
    const selectedQuotes = selectedIds
      .map((id) => data.candidates.find((quote) => quote.id === id))
      .filter((quote): quote is QuoteCandidate => Boolean(quote));
    const items: ArchiveItem[] = selectedQuotes.map((quote, index) => ({
      index,
      quoteId: quote.id,
      speaker: quote.speaker,
      text: editedTexts[quote.id] ?? quote.text,
    }));
    setRendering(true);
    try {
      const archive = await buildQuoteArchive({
        projectId,
        items,
        template,
        projectTitle: data.projectTitle,
        renderPng: (item, tpl) =>
          renderQuoteCardToPng(
            {
              text: item.text,
              speaker: item.speaker,
              themeLabel: '金句',
              projectTitle: data.projectTitle,
            },
            tpl,
          ),
      });
      downloadBlob(archive.blob, archive.fileName);
      setZipInfo({ fileName: archive.fileName, count: archive.entries.length });
      setNotice({ kind: 'success', text: `已渲染 ${archive.entries.length} 张 PNG 并打包：${archive.fileName}` });
    } catch (error) {
      setNotice({ kind: 'error', text: `批量渲染失败：${errorMessage(error)}` });
    } finally {
      setRendering(false);
    }
  }, [data, editedTexts, projectId, selectedIds, templateId]);

  const quoteLabel = useCallback(
    (quoteId: string | null) => {
      if (!quoteId) {
        return '未播放';
      }
      const quote = candidates.find((item) => item.id === quoteId);
      return quote ? `${quote.id} · ${quote.speaker}` : quoteId;
    },
    [candidates],
  );

  if (load.status === 'loading') {
    return (
      <div className="page page--center" data-testid="page-loading">
        <Loading text="正在加载候选金句…" />
      </div>
    );
  }

  if (load.status === 'error') {
    return (
      <div className="page page--center" data-testid="page-error">
        <h1>项目加载失败</h1>
        <p>{load.message}</p>
      </div>
    );
  }

  const workbench = load.data;
  const template = getTemplate(templateId);

  return (
    <div
      className="page"
      data-testid="quote-workbench"
      data-selected-count={selectedCount}
      data-review-status={workbench.reviewStatus}
      data-min-selected={MIN_SELECTED}
      data-max-selected={MAX_SELECTED}
    >
      <header className="page-head">
        <div className="breadcrumb">个人 IP 内容助手 / 项目 {projectId} / 金句候选</div>
        <div className="head-row">
          <div>
            <h1>金句候选挑选与金句卡预览</h1>
            <p className="subtitle">{workbench.episodeTitle}</p>
          </div>
          <div className="head-tags">
            <Tag variant="outline" className="head-tag">录制 {workbench.recordedAt}</Tag>
            <Tag variant="outline" className="head-tag">{workbench.candidates.length} 条候选</Tag>
            <Tag
              theme={approved ? 'success' : 'warning'}
              variant="light"
              data-testid="review-status-tag"
              className="head-tag"
            >
              {approved ? '审核已通过' : '待审核'}
            </Tag>
          </div>
        </div>
      </header>

      {notice && (
        <div className={`notice notice--${notice.kind}`} role="status" data-testid="notice">
          <span>{notice.text}</span>
          <button type="button" className="notice-close" onClick={() => setNotice(null)} aria-label="关闭提示">
            ×
          </button>
        </div>
      )}

      <main className="workbench">
        <section className="left-col" aria-label="候选金句列表">
          <div className="list-head">
            <div>
              <h2>候选金句</h2>
              <p className="list-sub">
                {workbench.candidates.length} 条候选 · {selectableCount} 条可入选 · 敏感标记 {sensitiveCount} 条（置灰不可勾选）
              </p>
            </div>
            <span className="rule-hint">勾选 {MIN_SELECTED}–{MAX_SELECTED} 条</span>
          </div>

          <div className="candidate-list" data-testid="candidate-list">
            {candidates.map((quote) => (
              <CandidateCard
                key={quote.id}
                quote={quote}
                selected={selectedIds.includes(quote.id)}
                selectable={isSelectable(quote.sensitive)}
                playing={player.quoteId === quote.id && player.status === 'playing'}
                playback={player}
                context={contexts[quote.id] ?? null}
                contextLoading={contextLoadingId === quote.id}
                contextOpen={contextOpenId === quote.id}
                editOpen={editOpenId === quote.id}
                editedText={editedTexts[quote.id] ?? null}
                onToggleSelect={() => handleToggleSelect(quote)}
                onListen={() => handleListen(quote)}
                onToggleContext={() => void handleToggleContext(quote)}
                onToggleEdit={() => setEditOpenId((current) => (current === quote.id ? null : quote.id))}
                onSaveEdit={(text) => handleSaveEdit(quote, text)}
                onResetEdit={() => handleResetEdit(quote)}
              />
            ))}
          </div>

          <SubmitBar selectedCount={selectedCount} submitting={submitting} onSubmit={() => void handleSubmit()} />
        </section>

        <aside className="right-col" aria-label="金句卡预览与审核">
          <TemplatePicker value={templateId} onChange={setTemplateId} />

          <section className="preview-panel">
            <div className="panel-title">
              <span>金句卡预览</span>
              <span className="panel-sub">
                {approved ? `正式预览 · ${template.name}` : `草稿预览 · ${template.name}`}
              </span>
            </div>
            <div className="preview-stage">
              <CardPreview
                quote={previewQuote}
                template={template}
                watermark={!approved}
                projectTitle={workbench.projectTitle}
              />
            </div>
            <p className="preview-meta" data-testid="preview-meta">
              {previewQuote
                ? `当前预览：${previewQuote.id} · ${previewQuote.speaker} · ${previewQuote.recordedAt}`
                : '尚未勾选任何金句，预览为占位内容'}
            </p>
          </section>

          <section className="review-panel">
            <div className="panel-title">
              <span>审核与导出</span>
              <span className="panel-sub">
                {approved ? '已通过审核，可批量导出' : '未审核：预览带草稿水印，不可导出'}
              </span>
            </div>
            {approved ? (
              <Button
                theme="primary"
                block
                tag="button"
                loading={rendering}
                disabled={!canSubmitSelection(selectedCount)}
                onClick={() => void handleBatchDownload()}
                data-testid="batch-download"
              >
                批量渲染并下载 PNG（zip）
              </Button>
            ) : (
              <Button
                theme="primary"
                variant="outline"
                block
                loading={submitting}
                onClick={() => void handleApprove()}
                data-testid="approve-project"
              >
                模拟审核通过（演示用）
              </Button>
            )}
            <p className="review-note">
              {approved
                ? `将按「${template.name}」模板把已选的 ${selectedCount} 条金句渲染为 PNG 并打包下载。`
                : '审核通过前不出现批量下载按钮；水印用于提示该卡尚未定稿。'}
            </p>
            {zipInfo && (
              <p className="zip-result" data-testid="zip-result">
                最近生成：{zipInfo.fileName}（{zipInfo.count} 张 PNG）
              </p>
            )}
          </section>

          <PlaybackMonitor player={player} logs={logs} quoteLabel={quoteLabel} />

          <section className="meta-panel">
            <div className="panel-title">
              <span>素材信息</span>
            </div>
            <dl className="meta-grid">
              <div>
                <dt>项目</dt>
                <dd>{workbench.projectId}</dd>
              </div>
              <div>
                <dt>音轨时长</dt>
                <dd>{Math.round(workbench.audioDurationMs / 1000)} 秒（mock）</dd>
              </div>
              <div>
                <dt>模板数</dt>
                <dd>{CARD_TEMPLATES.length}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </main>

      <audio ref={audioRef} src={workbench.audioUrl} preload="metadata" className="sr-audio" data-testid="quote-audio" />

      <Dialog
        visible={Boolean(submitResult)}
        header="入选金句已提交"
        width={520}
        onClose={() => setSubmitResult(null)}
        footer={
          <Button theme="primary" onClick={() => setSubmitResult(null)} data-testid="submit-dialog-close">
            知道了
          </Button>
        }
      >
        {submitResult && (
          <div className="dialog-body" data-testid="submit-dialog">
            <p>提交编号：{submitResult.submissionId}</p>
            <p>入选条数：{submitResult.count} 条</p>
            <p>提交时间：{submitResult.submittedAt}</p>
            <p className="dialog-note">后续可在内容助手「入选记录」中继续补访谈上下文。</p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
