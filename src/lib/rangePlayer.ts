export type PlaybackStatus = 'idle' | 'playing' | 'ended';

/** 只暴露播放区间逻辑真正需要的能力，便于单测注入假音频 */
export interface AudioLike {
  src: string;
  currentTime: number;
  pause(): void;
  play(): void | Promise<void>;
}

export interface PlaybackRange {
  quoteId: string;
  startMs: number;
  endMs: number;
  audioUrl: string;
}

export interface PlaybackSnapshot {
  status: PlaybackStatus;
  quoteId: string | null;
  startMs: number;
  endMs: number;
  /** 当前播放头，永远落在 [startMs, endMs] 内 */
  positionMs: number;
  /** 本次播放观测到的最大位置，用于证明没有越界 */
  maxPositionMs: number;
}

export type PlaybackEvent = 'start' | 'ended' | 'stop' | 'switch';

export interface PlaybackLogEntry {
  seq: number;
  event: PlaybackEvent;
  quoteId: string;
  positionMs: number;
  startMs: number;
  endMs: number;
  at: string;
}

export const IDLE_SNAPSHOT: PlaybackSnapshot = {
  status: 'idle',
  quoteId: null,
  startMs: 0,
  endMs: 0,
  positionMs: 0,
  maxPositionMs: 0,
};

export class RangePlaybackController {
  private snapshot: PlaybackSnapshot = { ...IDLE_SNAPSHOT };

  private seq = 0;

  constructor(
    private readonly audio: AudioLike,
    private readonly onChange?: (snapshot: PlaybackSnapshot) => void,
    private readonly onLog?: (entry: PlaybackLogEntry) => void,
  ) {}

  getState(): PlaybackSnapshot {
    return this.snapshot;
  }

  /** 播放入选句的 [startMs, endMs]；重复点击同一句视为停止 */
  play(range: PlaybackRange): PlaybackSnapshot {
    if (!Number.isFinite(range.startMs) || !Number.isFinite(range.endMs) || range.endMs <= range.startMs) {
      throw new Error('播放区间无效：endMs 必须大于 startMs');
    }
    if (range.startMs < 0) {
      throw new Error('播放区间无效：startMs 不能为负数');
    }
    if (this.snapshot.status === 'playing' && this.snapshot.quoteId === range.quoteId) {
      return this.stop('switch');
    }
    this.audio.pause();
    this.audio.src = range.audioUrl;
    this.audio.currentTime = range.startMs / 1000;
    this.snapshot = {
      status: 'playing',
      quoteId: range.quoteId,
      startMs: range.startMs,
      endMs: range.endMs,
      positionMs: range.startMs,
      maxPositionMs: range.startMs,
    };
    this.emit();
    this.log('start', range.quoteId);
    try {
      const played = this.audio.play();
      if (played && typeof (played as Promise<void>).catch === 'function') {
        (played as Promise<void>).catch(() => undefined);
      }
    } catch {
      // 浏览器自动播放策略可能拒绝 play()，播放头仍停在 startMs，不越界
    }
    return this.snapshot;
  }

  /** 由 60ms 轮询或音频 timeupdate 驱动；到达 endMs 立即暂停并夹紧 */
  tick(): PlaybackSnapshot {
    if (this.snapshot.status !== 'playing') {
      return this.snapshot;
    }
    const rawMs = Math.round(this.audio.currentTime * 1000);
    if (rawMs <= this.snapshot.startMs) {
      if (rawMs < this.snapshot.startMs - 1) {
        this.audio.currentTime = this.snapshot.startMs / 1000;
      }
      return this.snapshot;
    }
    if (rawMs >= this.snapshot.endMs) {
      this.audio.pause();
      this.audio.currentTime = this.snapshot.endMs / 1000;
      this.snapshot = {
        ...this.snapshot,
        status: 'ended',
        positionMs: this.snapshot.endMs,
        maxPositionMs: Math.max(this.snapshot.maxPositionMs, this.snapshot.endMs),
      };
      this.emit();
      this.log('ended', this.snapshot.quoteId ?? '');
      return this.snapshot;
    }
    this.snapshot = {
      ...this.snapshot,
      positionMs: rawMs,
      maxPositionMs: Math.max(this.snapshot.maxPositionMs, rawMs),
    };
    this.emit();
    return this.snapshot;
  }

  stop(event: PlaybackEvent = 'stop'): PlaybackSnapshot {
    const wasActive = this.snapshot.status === 'playing';
    if (wasActive) {
      this.audio.pause();
      this.snapshot = { ...this.snapshot, status: 'idle' };
      this.emit();
      this.log(event, this.snapshot.quoteId ?? '');
    }
    return this.snapshot;
  }

  private emit(): void {
    this.onChange?.({ ...this.snapshot });
  }

  private log(event: PlaybackEvent, quoteId: string): void {
    this.seq += 1;
    this.onLog?.({
      seq: this.seq,
      event,
      quoteId,
      positionMs: this.snapshot.positionMs,
      startMs: this.snapshot.startMs,
      endMs: this.snapshot.endMs,
      at: new Date().toISOString(),
    });
  }
}

