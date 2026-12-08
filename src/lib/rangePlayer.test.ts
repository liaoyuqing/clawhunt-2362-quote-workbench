import { describe, expect, it, vi } from 'vitest';
import { RangePlaybackController, type AudioLike, type PlaybackLogEntry } from './rangePlayer';

class FakeAudio implements AudioLike {
  src = '';
  currentTime = 0;
  paused = true;
  play = vi.fn(() => {
    this.paused = false;
    return Promise.resolve();
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
}

const RANGE = { quoteId: 'q-001', startMs: 72000, endMs: 89000, audioUrl: '/mock-media/interview-mock.mp3' };

function createController() {
  const audio = new FakeAudio();
  const logs: PlaybackLogEntry[] = [];
  const controller = new RangePlaybackController(audio, undefined, (entry) => logs.push(entry));
  return { audio, logs, controller };
}

describe('AC4 只播放金句区间', () => {
  it('播放起点精确落在 startMs', () => {
    const { audio, controller } = createController();
    audio.currentTime = 0;
    controller.play(RANGE);
    expect(audio.src).toBe(RANGE.audioUrl);
    expect(audio.currentTime).toBe(72);
    expect(controller.getState()).toMatchObject({
      status: 'playing',
      quoteId: 'q-001',
      startMs: 72000,
      endMs: 89000,
      positionMs: 72000,
    });
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  it('区间内推进播放头', () => {
    const { audio, controller } = createController();
    controller.play(RANGE);
    audio.currentTime = 78.25;
    const snapshot = controller.tick();
    expect(snapshot.positionMs).toBe(78250);
    expect(snapshot.status).toBe('playing');
  });

  it('越过 endMs 立即暂停并把位置夹到终点', () => {
    const { audio, controller } = createController();
    controller.play(RANGE);
    audio.currentTime = 89.4;
    const snapshot = controller.tick();
    expect(snapshot.status).toBe('ended');
    expect(snapshot.positionMs).toBe(89000);
    expect(snapshot.maxPositionMs).toBe(89000);
    expect(audio.pause).toHaveBeenCalled();
    expect(audio.currentTime).toBe(89);
  });

  it('连续推进也不会让最大位置越过 endMs', () => {
    const { audio, controller } = createController();
    controller.play(RANGE);
    for (const seconds of [72, 75.2, 81.9, 88.99, 96]) {
      audio.currentTime = seconds;
      controller.tick();
    }
    expect(controller.getState().maxPositionMs).toBe(89000);
    expect(controller.getState().positionMs).toBe(89000);
  });

  it('音频被外部回退到 startMs 之前时夹回起点', () => {
    const { audio, controller } = createController();
    controller.play(RANGE);
    audio.currentTime = 60;
    controller.tick();
    expect(audio.currentTime).toBe(72);
    expect(controller.getState().positionMs).toBe(72000);
  });

  it('切换另一条金句时重新定位到新的 startMs', () => {
    const { audio, controller } = createController();
    controller.play(RANGE);
    audio.currentTime = 80;
    controller.tick();
    const other = { quoteId: 'q-003', startMs: 220000, endMs: 242000, audioUrl: '/other.mp3' };
    controller.play(other);
    expect(audio.currentTime).toBe(220);
    expect(audio.src).toBe('/other.mp3');
    expect(controller.getState().quoteId).toBe('q-003');
  });

  it('再次播放同一句视为停止', () => {
    const { audio, controller } = createController();
    controller.play(RANGE);
    controller.play(RANGE);
    expect(controller.getState().status).toBe('idle');
    expect(audio.pause).toHaveBeenCalled();
  });

  it('非法区间直接拒绝', () => {
    const { controller } = createController();
    expect(() => controller.play({ ...RANGE, endMs: RANGE.startMs })).toThrow('播放区间无效');
    expect(() => controller.play({ ...RANGE, startMs: -1 })).toThrow('播放区间无效');
  });

  it('事件流记录起点与终点位置', () => {
    const { audio, logs, controller } = createController();
    controller.play(RANGE);
    audio.currentTime = 89.2;
    controller.tick();
    expect(logs.map((entry) => entry.event)).toEqual(['start', 'ended']);
    expect(logs[0]).toMatchObject({ quoteId: 'q-001', positionMs: 72000, startMs: 72000, endMs: 89000 });
    expect(logs[1]).toMatchObject({ quoteId: 'q-001', positionMs: 89000, startMs: 72000, endMs: 89000 });
  });
});

