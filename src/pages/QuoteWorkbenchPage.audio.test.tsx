import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWorkbench } from '../test/pageHarness';

function audioElement(): HTMLAudioElement {
  return screen.getByTestId('quote-audio') as HTMLAudioElement;
}

describe('AC4 听原声只播放该金句起止区间', () => {
  it('点击后从 start_ms 开始，播放头显示在区间起点', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('listen-q-001'));
    expect(audioElement().currentTime).toBe(72);
    expect(screen.getByTestId('playback-status')).toHaveTextContent('播放中');
    expect(screen.getByTestId('playback-range')).toHaveTextContent('01:12.0 – 01:29.0');
    expect(screen.getByTestId('playback-position')).toHaveTextContent('72,000 ms');
    expect(screen.getByTestId('range-player-q-001')).toBeInTheDocument();
  });

  it('区间中段仍处于播放状态', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('listen-q-001'));
    audioElement().currentTime = 80.4;
    await waitFor(() => expect(screen.getByTestId('playback-position')).toHaveTextContent('80,400 ms'));
    expect(screen.getByTestId('playback-status')).toHaveTextContent('播放中');
  });

  it('越过 end_ms 后自动停止并夹到终点', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('listen-q-001'));
    audioElement().currentTime = 89.6;
    await waitFor(() => expect(screen.getByTestId('playback-status')).toHaveTextContent('已到终点并停止'));
    expect(screen.getByTestId('playback-position')).toHaveTextContent('89,000 ms');
    expect(screen.getByTestId('playback-max')).toHaveTextContent('89,000 ms');
    expect(audioElement().currentTime).toBe(89);
  });

  it('播放另一条金句时切换到对应区间', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('listen-q-003'));
    expect(audioElement().currentTime).toBe(220);
    expect(screen.getByTestId('playback-range')).toHaveTextContent('03:40.0 – 04:02.0');
    expect(screen.getByTestId('playback-quote')).toHaveTextContent('q-003');
  });

  it('再次点击同一句即停止播放', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('listen-q-002'));
    expect(screen.getByTestId('playback-status')).toHaveTextContent('播放中');
    await user.click(screen.getByTestId('listen-q-002'));
    expect(screen.getByTestId('playback-status')).toHaveTextContent('空闲');
    expect(screen.queryByTestId('range-player-q-002')).not.toBeInTheDocument();
  });

  it('事件流记录本次播放的起止毫秒数', async () => {
    const user = await renderWorkbench();
    await user.click(screen.getByTestId('listen-q-002'));
    audioElement().currentTime = 146.4;
    await waitFor(() => expect(screen.getByTestId('playback-log')).toHaveTextContent('到达 endMs 自动停止'));
    const log = screen.getByTestId('playback-log');
    expect(log).toHaveTextContent('q-002');
    expect(log).toHaveTextContent('125,000–146,000 ms');
  });
});

