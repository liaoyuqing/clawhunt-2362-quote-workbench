// 证据脚本：用本机 Playwright Chromium 打开构建产物，产出截图与录屏，并把实测数值写入 docs/checks/evidence-run.json
import { chromium } from 'playwright-core';
import { access, mkdir, readdir, writeFile, copyFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import os from 'node:os';

const ROOT = path.resolve(process.cwd());
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const RECS = path.join(ROOT, 'docs', 'recordings');
const CHECKS = path.join(ROOT, 'docs', 'checks');
const RAW_VIDEO = path.join(RECS, 'raw');
const BASE_URL = process.env.BASE_URL;
const ROUTE = '/workbench/ip/projects/prj-2026-001/quotes';
const VIEWPORT = { width: 1440, height: 900 };
const SCALE = 2;

async function findChromium() {
  const root = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local'), 'ms-playwright');
  const entries = (await readdir(root)).filter((name) => name.startsWith('chromium-')).sort();
  for (const entry of entries.reverse()) {
    for (const sub of ['chrome-win64', 'chrome-win']) {
      const exe = path.join(root, entry, sub, 'chrome.exe');
      try {
        await access(exe);
        return exe;
      } catch {
        // 继续找下一个目录布局
      }
    }
  }
  throw new Error('未找到本机 Playwright Chromium');
}

async function shot(page, name, options = {}) {
  const file = path.join(SHOTS, name);
  await page.screenshot({ path: file, ...options });
  return file;
}

async function text(page, testId) {
  return (await page.locator(`[data-testid="${testId}"]`).innerText()).trim();
}

async function audioTime(page) {
  return page.evaluate(() => {
    const audio = document.querySelector('[data-testid="quote-audio"]');
    return audio ? Math.round(audio.currentTime * 1000) : -1;
  });
}

async function main() {
  if (!BASE_URL) {
    throw new Error('缺少 BASE_URL：先启动 vite preview，再把终端打印的地址赋给 BASE_URL 环境变量');
  }
  await mkdir(SHOTS, { recursive: true });
  await mkdir(RECS, { recursive: true });
  await mkdir(CHECKS, { recursive: true });
  await mkdir(RAW_VIDEO, { recursive: true });
  await rm(RAW_VIDEO, { recursive: true, force: true });
  await mkdir(RAW_VIDEO, { recursive: true });

  const chromiumPath = await findChromium();
  const browser = await chromium.launch({
    executablePath: chromiumPath,
    args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    recordVideo: { dir: RAW_VIDEO, size: VIEWPORT },
  });
  const page = await context.newPage();
  const evidence = {
    baseUrl: 'vite preview (local)',
    route: ROUTE,
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    chromium: path.basename(path.dirname(path.dirname(chromiumPath))),
    startedAt: new Date().toISOString(),
    checks: {},
    screenshots: [],
  };

  await page.goto(BASE_URL + ROUTE, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="quote-workbench"]').waitFor();
  await page.waitForTimeout(600);

  // AC0 概览截图：候选列表 + 模板 + 预览 + 审核区
  evidence.screenshots.push(await shot(page, '01-workbench-overview.png', { fullPage: true }));

  // AC2 敏感候选置灰且不可勾选
  const pendingDisabled = await page.locator('[data-testid="pick-q-005"] input').isDisabled();
  const removeDisabled = await page.locator('[data-testid="pick-q-007"] input').isDisabled();
  const pendingClass = await page.locator('[data-testid="candidate-q-005"]').getAttribute('class');
  const pendingTag = await text(page, 'sensitive-tag-q-005');
  await page.locator('[data-testid="candidate-q-005"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  evidence.screenshots.push(await shot(page, '02-ac2-sensitive-muted.png', { fullPage: true }));
  evidence.checks.ac2 = {
    pendingCheckboxDisabled: pendingDisabled,
    removeCheckboxDisabled: removeDisabled,
    pendingCardClass: pendingClass,
    pendingTagText: pendingTag,
    selectionCountAfterRender: await text(page, 'selection-count'),
  };

  // AC3 未审核：草稿水印，无批量下载按钮
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  const watermarkCount = await page.locator('[data-testid="preview-watermark"] span').count();
  const batchVisibleBefore = await page.locator('[data-testid="batch-download"]').count();
  const reviewTagBefore = await text(page, 'review-status-tag');
  evidence.screenshots.push(await shot(page, '03-ac3-draft-watermark.png', {
    clip: { x: 800, y: 0, width: 640, height: 900 },
  }));

  // AC4 听原声：只播放该金句区间
  const jumpBefore = await audioTime(page);
  await page.locator('[data-testid="listen-q-001"]').click();
  await page.waitForTimeout(400);
  const afterStartMs = await audioTime(page);
  const rangeText = await text(page, 'playback-range');
  const statusPlaying = await text(page, 'playback-status');
  const samples = [];
  for (let i = 0; i < 4; i += 1) {
    await page.waitForTimeout(600);
    samples.push({ audioMs: await audioTime(page), positionText: await text(page, 'playback-position') });
  }
  evidence.screenshots.push(await shot(page, '04-ac4-audio-range-playing.png', { fullPage: true }));

  // 切换另一条金句，播放头必须跳到该句起点
  await page.locator('[data-testid="listen-q-003"]').click();
  await page.waitForTimeout(500);
  const switchMs = await audioTime(page);
  const switchRange = await text(page, 'playback-range');
  await page.waitForTimeout(900);
  evidence.screenshots.push(await shot(page, '05-ac4-audio-switch.png', { fullPage: true }));

  // 再次点击同句停止
  await page.locator('[data-testid="listen-q-003"]').click();
  await page.waitForTimeout(400);
  const stoppedStatus = await text(page, 'playback-status');
  const maxPosition = await text(page, 'playback-max');
  evidence.checks.ac4 = {
    audioTimeBeforePlayMs: jumpBefore,
    audioTimeAfterPlayMs: afterStartMs,
    playbackRangeText: rangeText,
    statusAfterPlay: statusPlaying,
    progressionSamples: samples,
    switchAudioTimeMs: switchMs,
    switchRangeText: switchRange,
    statusAfterSecondClick: stoppedStatus,
    maxPositionText: maxPosition,
  };

  // AC1 页面侧：勾选 3 条后提交按钮可用（边界由单元测试覆盖，这里给可用态截图）
  for (const id of ['q-001', 'q-002', 'q-004']) {
    await page.locator(`[data-testid="pick-${id}"] .t-checkbox`).click();
  }
  await page.waitForTimeout(300);
  const submitEnabled = await page.locator('[data-testid="submit-selection"]').isEnabled();
  const submitDisabledCount = await page.evaluate(() => {
    const bar = document.querySelector('[data-testid="submit-bar"]');
    return bar ? bar.getAttribute('data-can-submit') : null;
  });
  evidence.screenshots.push(await shot(page, '06-ac1-selection-ready.png', { fullPage: true }));
  evidence.checks.ac1 = {
    submitEnabledWithThreePicked: submitEnabled,
    submitBarDataCanSubmit: submitDisabledCount,
    selectionCountText: await text(page, 'selection-count'),
    hintText: await text(page, 'selection-hint'),
  };

  // AC3 审核通过：水印消失 + 批量下载按钮出现且可用（已选 3 条）
  await page.locator('[data-testid="approve-project"]').click();
  await page.locator('[data-testid="batch-download"]').waitFor();
  await page.waitForTimeout(500);
  const watermarkAfter = await page.locator('[data-testid="preview-watermark"]').count();
  const reviewTagAfter = await text(page, 'review-status-tag');
  const batchEnabled = await page.locator('[data-testid="batch-download"]').isEnabled();
  evidence.screenshots.push(await shot(page, '07-ac3-approved-batch-download.png', { fullPage: true }));
  evidence.checks.ac3 = {
    watermarkCellsBefore: watermarkCount,
    batchButtonBeforeApprove: batchVisibleBefore,
    reviewTagBefore,
    watermarkAfterApprove: watermarkAfter,
    reviewTagAfter,
    batchButtonEnabledAfterApprove: batchEnabled,
  };

  const video = page.video();
  await context.close();
  await browser.close();

  const rawPath = await video.path();
  const mp4 = path.join(RECS, 'ac4-audio-range-recording.mp4');
  await new Promise((resolve, reject) => {
    const ffmpeg = spawn('ffmpeg', ['-y', '-i', rawPath, '-vf', 'scale=1440:900', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg exit ' + code))));
  });
  await rm(RAW_VIDEO, { recursive: true, force: true });

  evidence.recording = path.relative(ROOT, mp4).split(path.sep).join('/');
  evidence.screenshots = evidence.screenshots.map((file) => path.relative(ROOT, file).split(path.sep).join('/'));
  evidence.finishedAt = new Date().toISOString();
  await writeFile(path.join(CHECKS, 'evidence-run.json'), JSON.stringify(evidence, null, 2), 'utf8');
  console.log(JSON.stringify(evidence, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
