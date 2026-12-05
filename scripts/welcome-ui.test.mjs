// 零项目欢迎页：管理端欢迎界面、显示端空状态、默认 macOS 浅色
// 运行: node --test scripts/welcome-ui.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const WebSocket = require('ws');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3483;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_PASSWORD = 'test-admin-pass';

function chromiumPath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try {
    return execFileSync('which', ['chromium'], { encoding: 'utf8' }).trim();
  } catch (_) {
    try {
      return execFileSync('which', ['google-chrome'], { encoding: 'utf8' }).trim();
    } catch (_) {
      return null;
    }
  }
}

const skipReason = !chromiumPath()
  ? '未找到 Chromium（设置 CHROME_PATH 或安装 chromium / google-chrome）'
  : !existsSync(path.join(ROOT, 'public/v2/admin.html'))
    ? '未构建前端，请先运行 npm run build:web'
    : false;

async function waitCdpPort(profile) {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100; i += 1) {
    try {
      const port = Number(readFileSync(file, 'utf8').split('\n')[0]);
      if (Number.isInteger(port) && port > 0) return port;
    } catch (_) { /* retry */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}

async function stopProcess(proc) {
  if (!proc || proc.exitCode !== null) return;
  const exited = new Promise((resolve) => proc.once('exit', resolve));
  proc.kill('SIGTERM');
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 3000))]);
}

async function waitUrl(url, attempts = 100) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch (_) { /* retry */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}

test('零项目欢迎页与默认 macOS 浅色', { skip: skipReason }, async (t) => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'sb-welcome-'));
  const profile = mkdtempSync(path.join(tmpdir(), 'sb-welcome-chrome-'));
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      DATA_DIR: dataDir,
      STORAGE: 'json',
      LOG_LEVEL: 'error',
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD,
      ADMIN_PASSWORD_FILE: '',
      SESSION_TTL_HOURS: '',
      SESSION_REMEMBER_DAYS: '',
      COOKIE_SECURE: '',
      TRUST_PROXY: '',
      TLS_CERT_FILE: '',
      TLS_KEY_FILE: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const chrome = spawn(chromiumPath(), [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--window-size=1280,800', 'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(async () => {
    await Promise.all([stopProcess(chrome), stopProcess(server)]);
    rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  assert.ok(await waitUrl(BASE + '/api/health'), '服务未启动');
  const state = await (await fetch(BASE + '/api/state')).json();
  assert.deepEqual(state.projects, {}, '新库没有项目');

  const cdpPort = await waitCdpPort(profile);
  assert.ok(cdpPort, 'Chromium 未启动');
  assert.ok(await waitUrl(`http://127.0.0.1:${cdpPort}/json/version`), 'CDP 未就绪');
  const tab = await (await fetch(`http://127.0.0.1:${cdpPort}/json/new?${BASE}/display-v2`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  let seq = 0;
  const pending = new Map();
  ws.on('message', (buf) => {
    const message = JSON.parse(String(buf));
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  t.after(() => ws.close());
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
  });
  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true,
    });
    if (res.exceptionDetails) throw new Error('页面脚本异常：' + JSON.stringify(res.exceptionDetails));
    return res.result.value;
  };
  async function waitFor(expression, timeoutMs = 8000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await evalJs(`Boolean(${expression})`)) return true;
      await new Promise((r) => setTimeout(r, 100));
    }
    return false;
  }

  // 显示端：没有项目时显示等待画面，而不是空白/连接中
  assert.ok(await waitFor(`document.querySelector('.display-empty')`), '显示端显示零项目空状态');
  assert.ok(
    (await evalJs(`document.querySelector('.display-empty')?.textContent || ''`)).includes('尚未创建项目'),
    '显示端空状态包含提示',
  );

  // 管理端：登录后显示欢迎页
  await send('Page.navigate', { url: BASE + '/admin' });
  await new Promise((r) => setTimeout(r, 500));
  await waitFor(`document.querySelector('#login-username')`);
  await evalJs(`(() => {
    const setValue = (el, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setValue(document.querySelector('#login-username'), 'admin');
    setValue(document.querySelector('#login-password'), 'test-admin-pass');
    document.querySelector('.login-submit')?.click();
    return true;
  })()`);
  assert.ok(await waitFor(`document.querySelector('.welcome-screen')`), '管理端显示欢迎页');
  assert.equal(await evalJs(`document.body.dataset.theme || ''`), 'macos-light', '默认管理端主题为 macOS 浅色');
  const welcomeText = await evalJs(`document.querySelector('.welcome-screen')?.textContent || ''`);
  assert.ok(welcomeText.includes('ScreenScoreBoard'), '欢迎页包含品牌');
  assert.ok(welcomeText.includes('新建项目'), '欢迎页包含新建项目');
  assert.ok(welcomeText.includes('导入项目'), '欢迎页包含导入项目');
  assert.ok(welcomeText.includes('整库导入'), '欢迎页包含整库导入');
  assert.ok(welcomeText.includes('最近的') || welcomeText.includes('最近项目'), '欢迎页包含最近项目区域');

  // 从欢迎页创建项目后进入正常管理界面
  await evalJs(`(() => {
    const form = document.querySelector('.welcome-create');
    const input = form?.querySelector('input');
    if (!form || !input) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '欢迎页项目');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return true;
  })()`);
  assert.ok(await waitFor(`document.querySelector('.topbar')`), '创建项目后进入管理界');
  assert.equal(await evalJs(`Boolean(document.querySelector('.welcome-screen'))`), false, '欢迎页消失');
  assert.ok(
    (await evalJs(`document.body.textContent || ''`)).includes('欢迎页项目'),
    '新建项目出现在管理端',
  );

  const appearance = await evalJs(`(async () => {
    const trigger = [...document.querySelectorAll('.topbar button')]
      .find((btn) => btn.textContent.trim() === '外观设置');
    trigger?.click();
    await new Promise((resolve) => setTimeout(resolve, 120));
    return {
      opened: Boolean(document.querySelector('.topbar-popover')),
      inlineTheme: Boolean(document.querySelector('.topbar-popover .admin-theme-picker.inline select')),
      inlineSound: Boolean(document.querySelector('.topbar-popover .sound-quick-inline')),
      menuItems: document.querySelectorAll('.topbar-popover .appearance-menu-item').length,
      standaloneTheme: Boolean(document.querySelector('.topbar > .admin-theme-picker')),
      topbarMenus: [...document.querySelectorAll('.topbar .topbar-popover-trigger')]
        .map((btn) => btn.textContent.trim()),
      port: document.querySelector('.app-port')?.textContent?.trim() || '',
    };
  })()`);
  assert.equal(appearance.opened, true, '外观设置面板可打开');
  assert.equal(appearance.inlineTheme, true, '管理端主题已并入外观设置');
  assert.equal(appearance.inlineSound, true, '音效快捷设置并入外观设置');
  assert.equal(appearance.standaloneTheme, false, '顶栏不再有独立主题选择器');
  assert.equal(appearance.menuItems, 4, '外观设置保留排版/主题编辑器/主题工作室/资源库');
  assert.deepEqual(
    appearance.topbarMenus.slice(0, 4),
    ['项目', '外观设置', '课堂', '系统'],
    '顶栏按项目/外观/课堂/系统分组',
  );
  assert.equal(appearance.port, '端口 ' + PORT, '顶栏显示后端实际端口');

  const dataDialog = await evalJs(`(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    [...document.querySelectorAll('.topbar button')]
      .find((btn) => btn.textContent.trim() === '系统')?.click();
    await sleep(120);
    [...document.querySelectorAll('.topbar-popover button')]
      .find((btn) => btn.textContent.trim() === '数据与维护')?.click();
    await sleep(400);
    const dlg = [...document.querySelectorAll('.settings-dialog')]
      .find((el) => el.textContent.includes('数据与维护'));
    return {
      opened: Boolean(dlg),
      hasTools: Boolean(dlg && dlg.textContent.includes('导出项目')),
    };
  })()`);
  assert.equal(dataDialog.opened, true, '系统菜单可打开数据与维护');
  assert.equal(dataDialog.hasTools, true, '数据与维护包含数据工具');

  const windowManager = await evalJs(`(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const findDialog = () => [...document.querySelectorAll('.settings-dialog')]
      .find((el) => el.textContent.includes('数据与维护'));
    findDialog()?.querySelector('[aria-label="最小化"]')?.click();
    await sleep(900);
    const dock = document.querySelector('.wm-dock');
    const dockItem = [...document.querySelectorAll('.wm-dock-item')]
      .find((el) => el.textContent.includes('数据与维护'));
    const minimized = !findDialog();
    dockItem?.click();
    await sleep(300);
    const restored = Boolean(findDialog());
    // 拖动 Dock 到左侧：松手后吸附并写回项目设置
    const grip = document.querySelector('.wm-dock-grip');
    const gripRect = grip?.getBoundingClientRect();
    if (grip && gripRect) {
      grip.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, pointerId: 1, clientX: gripRect.left + 4, clientY: gripRect.top + 4,
      }));
      await sleep(60);
      window.dispatchEvent(new PointerEvent('pointermove', {
        bubbles: true, pointerId: 1, clientX: 16, clientY: innerHeight / 2,
      }));
      window.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, pointerId: 1, clientX: 16, clientY: innerHeight / 2,
      }));
    }
    await sleep(900);
    const dockLeft = Boolean(document.querySelector('.wm-dock.wm-dock-left'));
    findDialog()?.querySelector('[aria-label="最大化"]')?.click();
    await sleep(250);
    const dlg = findDialog();
    const maximized = Boolean(dlg?.classList.contains('wm-maximized'));
    const maxLeft = Math.round(dlg?.getBoundingClientRect().left || 0);

    // 还原后把标题栏拖到右边缘：应吸附为右半屏
    findDialog()?.querySelector('[aria-label="还原"]')?.click();
    await sleep(250);
    const header = findDialog()?.querySelector('.wm-titlebar');
    const headerRect = header?.getBoundingClientRect();
    if (header && headerRect) {
      header.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, pointerId: 2, clientX: headerRect.left + 60, clientY: headerRect.top + 10,
      }));
      await sleep(60);
      window.dispatchEvent(new PointerEvent('pointermove', {
        bubbles: true, pointerId: 2, clientX: innerWidth - 8, clientY: 300,
      }));
      window.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, pointerId: 2, clientX: innerWidth - 8, clientY: 300,
      }));
    }
    await sleep(300);
    const snappedDialog = findDialog();
    const snapped = Boolean(snappedDialog?.classList.contains('wm-snapped'));
    const snappedWidth = Math.round(snappedDialog?.getBoundingClientRect().width || 0);

    // 全屏：macOS 预设默认隐藏该按钮，管理端用 CSS 覆盖显示
    const fullscreenButton = findDialog()?.querySelector('[aria-label="全屏"]');
    const fullscreenVisible = Boolean(
      fullscreenButton && getComputedStyle(fullscreenButton).display !== 'none',
    );
    fullscreenButton?.click();
    await sleep(250);
    const fullscreen = Boolean(findDialog()?.classList.contains('wm-fullscreen'));
    const fullscreenDockHidden = !document.querySelector('.wm-dock');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(250);
    const fullscreenExited = !findDialog()?.classList.contains('wm-fullscreen');

    return {
      hasDock: Boolean(dock),
      minimized,
      restored,
      dockLeft,
      maximized,
      maxLeft,
      snapped,
      snappedWidth,
      fullscreenVisible,
      fullscreen,
      fullscreenDockHidden,
      fullscreenExited,
      desktopButton: Boolean(document.querySelector('.wm-dock-desktop')),
      wmPreset: findDialog()?.closest('.wm-root')?.getAttribute('data-wm-preset') ?? null,
      wmTheme: findDialog()?.closest('.wm-root')?.getAttribute('data-wm-theme') ?? null,
    };
  })()`);
  assert.equal(windowManager.hasDock, true, '窗口管理器提供 Dock');
  assert.equal(windowManager.minimized, true, '窗口可最小化到 Dock');
  assert.equal(windowManager.restored, true, 'Dock 可还原窗口');
  assert.equal(windowManager.dockLeft, true, 'Dock 可拖动并吸附到左侧');
  assert.equal(windowManager.maximized, true, '窗口可最大化');
  assert.ok(windowManager.maxLeft > 200, '左侧 Dock 时最大化窗口为其预留空间');
  assert.equal(windowManager.snapped, true, '标题栏拖到右边缘吸附为分屏');
  assert.ok(windowManager.snappedWidth < 700, '分屏窗口只占半屏');
  assert.equal(windowManager.fullscreenVisible, true, '预设主题下全屏按钮仍然可见');
  assert.equal(windowManager.fullscreen, true, '窗口可进入全屏');
  assert.equal(windowManager.fullscreenDockHidden, true, '全屏时隐藏 Dock');
  assert.equal(windowManager.fullscreenExited, true, 'Esc 可退出全屏');
  assert.equal(windowManager.desktopButton, true, 'Dock 提供显示桌面');
  assert.equal(windowManager.wmPreset, 'macos', '默认 macOS 主题映射到库的 macos 预设');
  assert.equal(windowManager.wmTheme, 'light', '默认 macOS 浅色映射到库的 light 主题');
});
