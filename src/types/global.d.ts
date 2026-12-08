import type { PlaybackLogEntry } from '../lib/rangePlayer';

declare global {
  interface Window {
    /** 验收取证用：区间播放事件流（start / ended / stop / switch） */
    __quotePlaybackLog?: PlaybackLogEntry[];
  }
}

export {};

