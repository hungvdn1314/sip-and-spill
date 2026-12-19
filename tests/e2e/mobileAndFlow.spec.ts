import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { chromium, expect, test, type Browser, type Page } from '@playwright/test';

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Could not determine free port')));
        return;
      }
      const port = addr.port;
      srv.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForHealth(baseUrl: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) {
        return;
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server did not become healthy at ${baseUrl} within ${timeoutMs}ms`);
}

function findCachedPlaywrightChromium(): string | undefined {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return undefined;
  const msPlaywrightDir = path.join(localAppData, 'ms-playwright');
  if (!fs.existsSync(msPlaywrightDir)) return undefined;

  const entries = fs
    .readdirSync(msPlaywrightDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith('chromium-'))
    .map((d) => d.name)
    .sort()
    .reverse();

  for (const dirName of entries) {
    const winCandidate = path.join(msPlaywrightDir, dirName, 'chrome-win64', 'chrome.exe');
    if (fs.existsSync(winCandidate)) return winCandidate;
    const win32Candidate = path.join(msPlaywrightDir, dirName, 'chrome-win32', 'chrome.exe');
    if (fs.existsSync(win32Candidate)) return win32Candidate;
    const linuxCandidate = path.join(msPlaywrightDir, dirName, 'chrome-linux', 'chrome');
    if (fs.existsSync(linuxCandidate)) return linuxCandidate;
  }
  return undefined;
}

async function launchChromiumBrowser(): Promise<Browser> {
  const envExec = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (envExec && fs.existsSync(envExec)) {
    return chromium.launch({ headless: true, executablePath: envExec });
  }

  try {
    return await chromium.launch({ headless: true });
  } catch {
    const fallback = findCachedPlaywrightChromium();
    if (!fallback) {
      throw new Error(
        'Could not launch Playwright Chromium via default path or %LOCALAPPDATA%\\ms-playwright'
      );
    }
    return chromium.launch({ headless: true, executablePath: fallback });
  }
}

async function assertMobileGeometry(
  page: Page,
  contextLabel: string,
  options?: { dialogOnly?: boolean }
): Promise<void> {
  if (options?.dialogOnly) {
    await page.evaluate(async () => {
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
      const active = dialogs[dialogs.length - 1];
      if (!active) return;
      await Promise.all(active.getAnimations().map((anim) => anim.finished.catch(() => {})));
    });
  }

  const result = await page.evaluate(async (opts) => {
    const dialogOnly = Boolean(opts?.dialogOnly);
    const errors: string[] = [];

    // 1. No horizontal overflow
    const scrollW = document.documentElement.scrollWidth;
    const clientW = document.documentElement.clientWidth;
    if (scrollW > clientW) {
      errors.push(`Horizontal overflow: scrollWidth=${scrollW} > clientWidth=${clientW}`);
    }

    const isVisible = (el: Element): boolean => {
      const style = window.getComputedStyle(el);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        Number(style.opacity) === 0
      ) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const describeEl = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const testid = el.getAttribute('data-testid');
      const aria = el.getAttribute('aria-label');
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
      return `${tag}${testid ? `[data-testid="${testid}"]` : ''}${aria ? `[aria="${aria}"]` : ''}("${text}")`;
    };

    let rootContainer: Element = document.body;
    if (dialogOnly) {
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(isVisible);
      if (dialogs.length === 0) {
        errors.push('Expected visible [role="dialog"] for modal/drawer geometry audit');
        return errors;
      }
      rootContainer = dialogs[dialogs.length - 1];
    }

    const interactiveSelector = 'button, a, input, select, [role="button"]';
    const rawControls = Array.from(rootContainer.querySelectorAll(interactiveSelector)).filter(
      (el) => {
        if (!isVisible(el)) return false;
        // Skip controls hidden underneath an active dialog backdrop if auditing non-dialog
        if (!dialogOnly && el.closest('[role="dialog"]')) return false;
        return true;
      }
    );

    // 2. Touch target minimum 44x44px
    const rects: Array<{ el: Element; rect: DOMRect; desc: string }> = [];
    for (const el of rawControls) {
      const rect = el.getBoundingClientRect();
      const desc = describeEl(el);
      if (rect.width < 44 || rect.height < 44) {
        errors.push(`Touch target < 44x44: ${desc} got ${rect.width.toFixed(1)}x${rect.height.toFixed(1)}`);
      }
      rects.push({ el, rect, desc });
    }

    // 3. Zero pairwise overlap between visible interactive controls in the same layout layer
    const getLayer = (el: Element): string => {
      if (dialogOnly) return 'dialog';
      if (el.closest('.topbar')) return 'topbar';
      if (el.closest('.party-dock')) return 'dock';
      return 'stage';
    };

    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i];
        const b = rects[j];
        if (getLayer(a.el) !== getLayer(b.el)) continue;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;

        const overlapX = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const overlapY = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (overlapX > 1 && overlapY > 1) {
          errors.push(
            `Control overlap (${overlapX.toFixed(1)}x${overlapY.toFixed(1)}px): ${a.desc} overlaps ${b.desc}`
          );
        }
      }
    }

    // 4. Verify main-stage controls are not obscured behind fixed TopBar or PartyDock
    if (!dialogOnly) {
      const topBar = document.querySelector('.topbar');
      const partyDock = document.querySelector('.party-dock');
      const mainStage = document.querySelector('.main-stage');

      if (mainStage) {
        const stageControls = rects.filter((item) => mainStage.contains(item.el));

        if (topBar && isVisible(topBar)) {
          window.scrollTo(0, 0);
          const topBarRect = topBar.getBoundingClientRect();
          for (const item of stageControls) {
            const r = item.el.getBoundingClientRect();
            if (r.top < topBarRect.bottom - 1 && r.bottom > 0) {
              errors.push(
                `Control obscured behind TopBar at scroll=0: ${item.desc} top=${r.top.toFixed(1)} < topBar.bottom=${topBarRect.bottom.toFixed(1)}`
              );
            }
          }
        }

        if (partyDock && isVisible(partyDock)) {
          window.scrollTo(0, document.documentElement.scrollHeight);
          const dockRect = partyDock.getBoundingClientRect();
          for (const item of stageControls) {
            const r = item.el.getBoundingClientRect();
            if (r.bottom > dockRect.top + 1 && r.top < window.innerHeight) {
              errors.push(
                `Control obscured behind PartyDock at max scroll: ${item.desc} bottom=${r.bottom.toFixed(1)} > dock.top=${dockRect.top.toFixed(1)}`
              );
            }
          }
        }

        // Scroll each stage control to center and verify hit-testing is not blocked by TopBar/PartyDock
        for (const item of stageControls) {
          item.el.scrollIntoView({ block: 'center', inline: 'nearest' });
          const r = item.el.getBoundingClientRect();
          const cx = Math.min(window.innerWidth - 1, Math.max(1, r.left + r.width / 2));
          const cy = Math.min(window.innerHeight - 1, Math.max(1, r.top + r.height / 2));
          const hit = document.elementFromPoint(cx, cy);
          if (hit && ((topBar && topBar.contains(hit)) || (partyDock && partyDock.contains(hit)))) {
            errors.push(`Control ${item.desc} hit-test obscured by fixed bar when centered`);
          }
        }

        window.scrollTo(0, 0);
      }
    }

    return errors;
  }, options);

  expect(result, `Geometry violations on [${contextLabel}]`).toEqual([]);
}

test.describe('Mobile Geometry & Real 2-Browser E2E Flow', () => {
  let serverProc: ChildProcess | null = null;
  let baseUrl = '';
  let browser: Browser | null = null;

  test.beforeAll(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const entryPath = path.resolve(process.cwd(), 'dist/server/index.js');

    serverProc = spawn(process.execPath, [entryPath], {
      env: {
        ...process.env,
        PORT: String(port),
        HOST: '127.0.0.1'
      },
      stdio: 'pipe'
    });

    await waitForHealth(baseUrl);
    browser = await launchChromiumBrowser();
  });

  test.afterAll(async () => {
    if (browser) {
      await browser.close();
      browser = null;
    }
    if (serverProc && !serverProc.killed) {
      serverProc.kill('SIGTERM');
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (serverProc && !serverProc.killed) {
            serverProc.kill('SIGKILL');
          }
          resolve();
        }, 3000);
        serverProc?.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 430, height: 932 }
  ]) {
    test(`audits zero overflow, >=44px touch targets, and zero overlap at ${viewport.width}x${viewport.height}`, async () => {
      const ctx = await browser!.newContext({ viewport });
      await ctx.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
        route.fulfill({ status: 200, contentType: 'text/css', body: '' })
      );
      const page = await ctx.newPage();
      const runtimeErrors: string[] = [];
      page.on('pageerror', (err) => runtimeErrors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          runtimeErrors.push(`console.error: ${msg.text()}`);
        }
      });

      try {
        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
        await page.getByTestId('create-room-btn').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `Landing ${viewport.width}`);

        // Join Modal
        await page.getByTestId('join-room-btn').click();
        await page.getByTestId('room-code-input').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `JoinModal ${viewport.width}`, { dialogOnly: true });
        await page.getByTestId('close-join-modal-btn').click();

        // Create Room -> Lobby
        await page.getByTestId('nickname-input').fill('Minh Host');
        await page.getByTestId('create-room-btn').click();
        await page.getByTestId('lobby-room-code').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `Lobby ${viewport.width}`);

        // Players Drawer
        await page.getByTestId('lobby-players-btn').click();
        await page.getByTestId('players-drawer').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `PlayersDrawer ${viewport.width}`, { dialogOnly: true });
        await page.getByTestId('close-players-drawer-btn').click();

        // Share / QR Drawer
        await page.getByTestId('lobby-share-btn').click();
        await page.getByTestId('share-drawer').waitFor({ state: 'visible' });
        await page.getByTestId('share-qr-image').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `ShareDrawer ${viewport.width}`, { dialogOnly: true });
        await page.getByTestId('close-share-drawer-btn').click();

        // Game 1: kings_cup (pre-draw & post-draw)
        await page.getByTestId('start-game-kings_cup').click();
        await page.getByTestId('draw-card-btn').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `KingsCup PreDraw ${viewport.width}`);

        await page.getByTestId('draw-card-btn').click();
        await page.locator('[aria-label^="Lá bài "]').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `KingsCup PostDraw ${viewport.width}`);

        // Game 2: truth_or_dare
        await page.getByTestId('host-controls-btn').click();
        await page.getByTestId('host-controls-modal').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `HostModal ${viewport.width}`, { dialogOnly: true });
        await page.getByTestId('host-switch-truth_or_dare').click();

        await page.getByRole('button', { name: 'Nói Thật' }).waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `TruthOrDare Choose ${viewport.width}`);
        await page.getByRole('button', { name: 'Nói Thật' }).click();
        await page.getByRole('button', { name: 'Đã Hoàn Thành' }).waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `TruthOrDare Prompt ${viewport.width}`);

        // Game 3: most_likely
        await page.getByTestId('host-controls-btn').click();
        await page.getByTestId('host-switch-most_likely').click();
        await page.getByRole('button', { name: 'Mở Kết Quả' }).waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `MostLikely Vote ${viewport.width}`);
        await page.getByRole('button', { name: 'Mở Kết Quả' }).click();
        await page.getByRole('button', { name: 'Câu Tiếp Theo' }).waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `MostLikely Revealed ${viewport.width}`);

        // Game 4: never_have_i_ever
        await page.getByTestId('host-controls-btn').click();
        await page.getByTestId('host-switch-never_have_i_ever').click();
        await page.getByRole('button', { name: 'Đã Từng (Uống 1 Ngụm)' }).waitFor({ state: 'visible' });
        await page.getByRole('button', { name: 'Đã Từng (Uống 1 Ngụm)' }).click();
        await assertMobileGeometry(page, `NeverHaveIEver ${viewport.width}`);

        // Game 5: undercover_spy
        await page.getByTestId('host-controls-btn').click();
        await page.getByTestId('host-switch-undercover_spy').click();
        await page.getByTestId('toggle-secret-word-btn').waitFor({ state: 'visible' });
        await page.getByTestId('toggle-secret-word-btn').click();
        await page.getByTestId('secret-word-value').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `UndercoverSpy ${viewport.width}`);

        // Game 6: deep_talk
        await page.getByTestId('host-controls-btn').click();
        await page.getByTestId('host-switch-deep_talk').click();
        await page.getByTestId('deep-talk-next-btn').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `DeepTalk ${viewport.width}`);

        // Game 7: paranoia (Thì Thầm Tò Mò) + Quick React + Active Picker
        await page.getByTestId('host-controls-btn').click();
        await page.getByTestId('host-switch-paranoia').click();
        await page.getByTestId('paranoia-secret-prompt').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `Paranoia ${viewport.width}`);

        // GameSummaryView (play kings_cup as solo player through all 52 cards -> summary)
        await page.getByTestId('host-controls-btn').click();
        await page.getByTestId('host-switch-kings_cup').click();
        await page.getByTestId('draw-card-btn').waitFor({ state: 'visible' });

        for (let step = 0; step < 53; step += 1) {
          if (await page.getByLabel('Tổng kết ván chơi').isVisible()) {
            break;
          }
          await page.getByTestId('draw-card-btn').waitFor({ state: 'visible' });
          await page.getByTestId('draw-card-btn').click();
          await page.getByTestId('draw-card-btn').waitFor({ state: 'hidden' });
          const ruleField = page.getByLabel('Nội dung luật mới');
          if (await ruleField.isVisible()) {
            await ruleField.fill('Luật vui');
            await page.getByRole('button', { name: 'Ghim Luật Lên Bàn' }).click();
          }
          await page.getByTestId('resolve-turn-btn').waitFor({ state: 'visible' });
          await page.getByTestId('resolve-turn-btn').click();
          await page.getByTestId('resolve-turn-btn').waitFor({ state: 'hidden' });
        }

        await page.getByLabel('Tổng kết ván chơi').waitFor({ state: 'visible' });
        await assertMobileGeometry(page, `GameSummary ${viewport.width}`);

        expect(runtimeErrors).toEqual([]);
      } finally {
        await ctx.close();
      }
    });
  }

  test('executes real 2-browser E2E party flow across host and guest phones', async () => {
    const hostCtx = await browser!.newContext({ viewport: { width: 375, height: 812 } });
    const guestCtx = await browser!.newContext({ viewport: { width: 430, height: 932 } });
    for (const ctx of [hostCtx, guestCtx]) {
      await ctx.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
        route.fulfill({ status: 200, contentType: 'text/css', body: '' })
      );
    }
    const hostPage = await hostCtx.newPage();
    const guestPage = await guestCtx.newPage();

    const errors: string[] = [];
    for (const [label, p] of [
      ['host', hostPage],
      ['guest', guestPage]
    ] as const) {
      p.on('pageerror', (err) => errors.push(`${label} pageerror: ${err.message}`));
      p.on('console', (msg) => {
        if (msg.type() === 'error') {
          errors.push(`${label} console.error: ${msg.text()}`);
        }
      });
    }

    try {
      // 1. Host creates room
      await hostPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await hostPage.getByTestId('nickname-input').fill('Minh Chủ Bàn');
      await hostPage.getByTestId('create-room-btn').click();
      const roomCodeEl = hostPage.getByTestId('lobby-room-code');
      await roomCodeEl.waitFor({ state: 'visible' });
      const roomCode = (await roomCodeEl.innerText()).trim();
      expect(roomCode).toHaveLength(5);

      // 2. Guest opens shared /room/:code link and joins
      await guestPage.goto(`${baseUrl}/room/${roomCode}`, { waitUntil: 'domcontentloaded' });
      await guestPage.getByTestId('room-code-input').waitFor({ state: 'visible' });
      await expect(guestPage.getByTestId('room-code-input')).toHaveValue(roomCode);
      await guestPage.getByTestId('nickname-input').fill('Vy Khách');
      await guestPage.getByTestId('confirm-join-btn').click();
      await guestPage.getByTestId('guest-waiting-banner').waitFor({ state: 'visible' });

      // Host sees 2/2 players in lobby
      await expect(hostPage.getByTestId('players-btn')).toContainText('2');

      // 3. Guest triggers "1-2-3 Zô!" cheers -> both phones render cheers overlay
      await guestPage.getByTestId('cheers-btn').click();
      await hostPage.getByTestId('cheers-overlay').waitFor({ state: 'visible' });
      await guestPage.getByTestId('cheers-overlay').waitFor({ state: 'visible' });

      // 4. Host starts King's Cup -> Guest transitions to game-stage
      await hostPage.getByTestId('start-game-kings_cup').click();
      await hostPage.getByTestId('draw-card-btn').waitFor({ state: 'visible' });
      await guestPage.getByTestId('game-stage').waitFor({ state: 'visible' });

      // 5. Host draws card -> Guest immediately renders drawn card in real time
      await hostPage.getByTestId('draw-card-btn').click();
      const hostCard = hostPage.locator('[aria-label^="Lá bài "]');
      const guestCard = guestPage.locator('[aria-label^="Lá bài "]');
      await hostCard.waitFor({ state: 'visible' });
      await guestCard.waitFor({ state: 'visible' });

      const hostCardLabel = await hostCard.getAttribute('aria-label');
      await expect(guestCard).toHaveAttribute('aria-label', hostCardLabel!);

      // Resolve any sub-action required by the drawn card (Rank 2/8 target pick or Rank 10/J rule input)
      const ruleInput = hostPage.getByLabel('Nội dung luật mới');
      if (await ruleInput.isVisible()) {
        await ruleInput.fill('Cấm nói tiếng Anh');
        await hostPage.getByRole('button', { name: 'Ghim Luật Lên Bàn' }).click();
      }
      const targetPickBtn = hostPage.getByRole('button', { name: 'Vy Khách' });
      if (await targetPickBtn.isVisible()) {
        await targetPickBtn.click();
      }

      await hostPage.getByTestId('resolve-turn-btn').waitFor({ state: 'visible' });
      await hostPage.getByTestId('resolve-turn-btn').click();
      await expect(guestPage.getByTestId('game-stage')).toContainText('Vòng 2');

      // 6. Switch to most_likely -> Guest votes -> Host reveals
      await hostPage.getByTestId('host-controls-btn').click();
      await hostPage.getByTestId('host-switch-most_likely').click();
      await guestPage.getByRole('button', { name: /Minh Chủ Bàn/ }).waitFor({ state: 'visible' });
      await guestPage.getByRole('button', { name: /Minh Chủ Bàn/ }).click();
      await expect(hostPage.getByTestId('game-stage')).toContainText('Đã vote: 1/2');
      await hostPage.getByRole('button', { name: 'Mở Kết Quả' }).click();
      await expect(guestPage.getByTestId('game-stage')).toContainText('Kết quả bình chọn');

      // 7. Switch to never_have_i_ever -> Guest responds -> Host sees live tally
      await hostPage.getByTestId('host-controls-btn').click();
      await hostPage.getByTestId('host-switch-never_have_i_ever').click();
      await guestPage.getByRole('button', { name: 'Đã Từng (Uống 1 Ngụm)' }).waitFor({ state: 'visible' });
      await guestPage.getByRole('button', { name: 'Đã Từng (Uống 1 Ngụm)' }).click();
      await expect(hostPage.getByTestId('game-stage')).toContainText('Đã uống (1)');

      // 8. Return to lobby -> both browsers return to lobby
      await hostPage.getByTestId('host-controls-btn').click();
      await hostPage.getByTestId('host-end-lobby-btn').click();
      await hostPage.getByTestId('lobby-room-code').waitFor({ state: 'visible' });
      await guestPage.getByTestId('lobby-room-code').waitFor({ state: 'visible' });

      expect(errors).toEqual([]);
    } finally {
      await hostCtx.close();
      await guestCtx.close();
    }
  });
});
