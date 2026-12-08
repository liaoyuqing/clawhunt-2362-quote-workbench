import type { PlaybackLogEntry, PlaybackSnapshot } from '../lib/rangePlayer';
import { formatMs, formatInt } from '../lib/format';

const EVENT_LABELS: Record<PlaybackLogEntry['event'], string> = {
  start: '开始播放',
  ended: '到达 endMs 自动停止',
  stop: '手动停止',
  switch: '切换/停止',
};

export interface PlaybackMonitorProps {
  player: PlaybackSnapshot;
  logs: PlaybackLogEntry[];
  quoteLabel: (quoteId: string | null) => string;
}

export function PlaybackMonitor({ player, logs, quoteLabel }: PlaybackMonitorProps) {
  const statusText =
    player.status === 'playing' ? '播放中' : player.status === 'ended' ? '已到终点并停止' : '空闲';
  return (
    <section className="monitor" data-testid="playback-monitor">
      <div className="panel-title">
        <span>原声播放监控</span>
        <span className="panel-sub">验收辅助 · 播放头被限制在金句区间内</span>
      </div>
      <dl className="monitor-grid">
        <div>
          <dt>当前金句</dt>
          <dd data-testid="playback-quote">{quoteLabel(player.quoteId)}</dd>
        </div>
        <div>
          <dt>播放区间</dt>
          <dd data-testid="playback-range">
            {player.quoteId ? `${formatMs(player.startMs)} – ${formatMs(player.endMs)}` : '—'}
            {player.quoteId ? `（${formatInt(player.endMs - player.startMs)} ms）` : ''}
          </dd>
        </div>
        <div>
          <dt>播放头</dt>
          <dd data-testid="playback-position">
            {player.quoteId ? `${formatInt(player.positionMs)} ms` : '—'}
          </dd>
        </div>
        <div>
          <dt>最大位置</dt>
          <dd data-testid="playback-max">
            {player.quoteId ? `${formatInt(player.maxPositionMs)} ms` : '—'}
          </dd>
        </div>
        <div>
          <dt>状态</dt>
          <dd data-testid="playback-status" data-status={player.status}>
            {statusText}
          </dd>
        </div>
      </dl>
      <p className="monitor-note">播放头始终落在区间内；到达 endMs 立即暂停并把位置夹到终点。</p>
      <div className="monitor-log">
        <div className="monitor-log-title">事件流</div>
        <ol data-testid="playback-log">
          {logs.length === 0 && <li className="monitor-log-empty">尚未播放</li>}
          {logs
            .slice(-5)
            .reverse()
            .map((entry) => (
              <li key={entry.seq} data-testid={`playback-log-${entry.seq}`}>
                <span className={`log-event log-event--${entry.event}`}>{EVENT_LABELS[entry.event]}</span>
                <span className="log-detail">
                  {entry.quoteId} · {formatInt(entry.startMs)}–{formatInt(entry.endMs)} ms · 位置{' '}
                  {formatInt(entry.positionMs)} ms
                </span>
              </li>
            ))}
        </ol>
      </div>
    </section>
  );
}

