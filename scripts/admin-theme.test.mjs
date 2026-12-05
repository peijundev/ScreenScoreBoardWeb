// 管理端主题：归一化、持久化与 CSS/HTML 契约
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function defineGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
  });
}

const memory = new Map();
defineGlobal('localStorage', {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => { memory.set(key, String(value)); },
  removeItem: (key) => { memory.delete(key); },
  clear: () => memory.clear(),
  key: (index) => Array.from(memory.keys())[index] ?? null,
  get length() { return memory.size; },
});
const body = { dataset: {} };
const docEl = {
  dataset: {},
  style: {
    vars: {},
    setProperty(key, value) {
      this.vars[key] = value;
    },
  },
};
defineGlobal('document', { body, documentElement: docEl });

const {
  ADMIN_THEMES,
  ADMIN_THEME_STORAGE_KEY,
  DEFAULT_ADMIN_THEME,
  normalizeAdminTheme,
  readAdminTheme,
  applyAdminTheme,
} = await import('../web/src/shared/adminTheme.ts');

const {
  ADMIN_RIPPLE_DEFAULTS,
  ADMIN_RIPPLE_LIMITS,
  ADMIN_RIPPLE_STORAGE_KEYS,
  normalizeAdminRipplePrefs,
  readAdminRipplePrefs,
  saveAdminRipplePrefs,
} = await import('../web/src/shared/adminRipple.ts');

const {
  ADMIN_SWITCH_DEFAULTS,
  ADMIN_SWITCH_LIMITS,
  ADMIN_SWITCH_STORAGE_KEYS,
  normalizeAdminSwitchPrefs,
  readAdminSwitchPrefs,
  saveAdminSwitchPrefs,
  applyAdminSwitchPrefs,
  switchHeightFor,
} = await import('../web/src/shared/adminSwitch.ts');

test('提供 Breeze / Adwaita / macOS / Android 各深/浅八套主题', () => {
  const ids = ADMIN_THEMES.map((item) => item.id);
  assert.deepEqual(ids, [
    'breeze-dark', 'breeze-light',
    'adwaita-dark', 'adwaita-light',
    'macos-dark', 'macos-light',
    'android-dark', 'android-light',
  ]);
  assert.equal(DEFAULT_ADMIN_THEME, 'macos-light');
  assert.equal(new Set(ADMIN_THEMES.map((item) => item.group)).size, 4);
});

test('旧值 dark/light 映射到 Breeze，未知值回退默认', () => {
  assert.equal(normalizeAdminTheme('dark'), 'breeze-dark');
  assert.equal(normalizeAdminTheme('light'), 'breeze-light');
  assert.equal(normalizeAdminTheme('adwaita-dark'), 'adwaita-dark');
  assert.equal(normalizeAdminTheme('android-dark'), 'android-dark');
  assert.equal(normalizeAdminTheme('unknown'), 'macos-light');
  assert.equal(normalizeAdminTheme(null), 'macos-light');
  assert.equal(normalizeAdminTheme(undefined), 'macos-light');
});

test('读取并持久化主题', () => {
  memory.clear();
  memory.set(ADMIN_THEME_STORAGE_KEY, 'android-light');
  assert.equal(readAdminTheme(), 'android-light');

  memory.set(ADMIN_THEME_STORAGE_KEY, 'dark');
  assert.equal(readAdminTheme(), 'breeze-dark');

  memory.set(ADMIN_THEME_STORAGE_KEY, 'not-a-theme');
  assert.equal(readAdminTheme(), 'macos-light');

  memory.clear();
  assert.equal(readAdminTheme(), 'macos-light');
});

test('应用主题写入 body 与 localStorage', () => {
  memory.clear();
  body.dataset = {};
  assert.equal(applyAdminTheme('android-dark'), 'android-dark');
  assert.equal(body.dataset.theme, 'android-dark');
  assert.equal(memory.get(ADMIN_THEME_STORAGE_KEY), 'android-dark');

  // persist:false 只改 DOM，不覆盖已保存值
  applyAdminTheme('breeze-light', { persist: false });
  assert.equal(body.dataset.theme, 'breeze-light');
  assert.equal(memory.get(ADMIN_THEME_STORAGE_KEY), 'android-dark');
});

test('CSS 包含八套主题与 macOS 磨砂 / Android M3 变量', () => {
  const css = readFileSync(path.join(root, 'public/admin.css'), 'utf8');
  assert.match(css, /body\[data-theme="dark"\],\s*body\[data-theme="breeze-dark"\]/);
  assert.match(css, /body\[data-theme="light"\],\s*body\[data-theme="breeze-light"\]/);
  assert.match(css, /body\[data-theme="adwaita-dark"\]/);
  assert.match(css, /body\[data-theme="adwaita-light"\]/);
  assert.match(css, /body\[data-theme="macos-dark"\]/);
  assert.match(css, /body\[data-theme="macos-light"\]/);
  assert.match(css, /body\[data-theme="android-dark"\]/);
  assert.match(css, /body\[data-theme="android-light"\]/);
  // macOS：Big Sur 磨砂（半透明 + backdrop-filter）与壁纸
  assert.match(css, /--frost-blur:\s*18px/);
  assert.match(css, /--wallpaper:/);
  assert.match(css, /backdrop-filter:\s*blur\(var\(--frost-blur\)\)\s*saturate\(var\(--frost-saturate\)\)/);
  assert.match(css, /background:\s*var\(--wallpaper\)/);
  // Android：Material 3 baseline 主色与胶囊按钮
  assert.match(css, /--accent:\s*#d0bcff/);
  assert.match(css, /--accent:\s*#6750a4/);
  assert.match(css, /--radius-large:\s*28px/);
  assert.match(css, /body\[data-theme\^="android"\] \.btn[\s\S]*?border-radius:\s*999px/);
  // Android：M3 交互（涟漪、状态层、filled 输入框、elevation）
  assert.match(css, /@keyframes ssb-ripple/);
  assert.match(css, /\.ssb-ripple-host/);
  assert.match(css, /--ripple-opacity/);
  assert.match(css, /--state-hover:/);
  assert.match(css, /--elevation-2:/);
  assert.match(css, /border-bottom:\s*1px solid var\(--border-strong\)/);
  assert.match(css, /\.topbar-popover/);
  // 其余主题变量未被破坏
  assert.match(css, /--accent:\s*#3584e4/);
  assert.match(css, /--accent:\s*#0a84ff/);
  assert.match(css, /--accent:\s*#007aff/);
  assert.match(css, /--radius-large:\s*0px/);
  assert.match(css, /--on-positive:\s*#ffffff/);
  assert.match(css, /border-radius:\s*var\(--radius-large, var\(--radius, 0\)\)/);
});

test('Android 涟漪默认开启，时长与强度有边界', () => {
  assert.deepEqual(ADMIN_RIPPLE_DEFAULTS, { enabled: true, durationMs: 450, opacity: 0.14 });
  assert.deepEqual(normalizeAdminRipplePrefs(), ADMIN_RIPPLE_DEFAULTS);
  assert.equal(normalizeAdminRipplePrefs({ durationMs: 10 }).durationMs, ADMIN_RIPPLE_LIMITS.durationMs.min);
  assert.equal(normalizeAdminRipplePrefs({ durationMs: 99999 }).durationMs, ADMIN_RIPPLE_LIMITS.durationMs.max);
  assert.equal(normalizeAdminRipplePrefs({ opacity: 0 }).opacity, ADMIN_RIPPLE_LIMITS.opacity.min);
  assert.equal(normalizeAdminRipplePrefs({ opacity: 9 }).opacity, ADMIN_RIPPLE_LIMITS.opacity.max);
  assert.equal(normalizeAdminRipplePrefs({ enabled: 'off' }).enabled, false);
  assert.equal(normalizeAdminRipplePrefs({ enabled: 'on' }).enabled, true);
  assert.equal(normalizeAdminRipplePrefs({ durationMs: 'abc' }).durationMs, ADMIN_RIPPLE_DEFAULTS.durationMs);
});

test('涟漪偏好持久化并可关闭', () => {
  memory.clear();
  const saved = saveAdminRipplePrefs({ enabled: false, durationMs: 600, opacity: 0.2 });
  assert.deepEqual(saved, { enabled: false, durationMs: 600, opacity: 0.2 });
  assert.equal(memory.get(ADMIN_RIPPLE_STORAGE_KEYS.enabled), 'off');
  assert.deepEqual(readAdminRipplePrefs(), saved);

  // 越界值读取时收敛到边界
  memory.set(ADMIN_RIPPLE_STORAGE_KEYS.durationMs, '99999');
  memory.set(ADMIN_RIPPLE_STORAGE_KEYS.opacity, '-1');
  assert.equal(readAdminRipplePrefs().durationMs, ADMIN_RIPPLE_LIMITS.durationMs.max);
  assert.equal(readAdminRipplePrefs().opacity, ADMIN_RIPPLE_LIMITS.opacity.min);

  memory.clear();
  assert.deepEqual(readAdminRipplePrefs(), ADMIN_RIPPLE_DEFAULTS);
});

test('苹果风格开关默认开启，尺寸与动画有边界', () => {
  assert.deepEqual(ADMIN_SWITCH_DEFAULTS, { enabled: true, size: 44, durationMs: 180 });
  assert.deepEqual(normalizeAdminSwitchPrefs(), ADMIN_SWITCH_DEFAULTS);
  assert.equal(normalizeAdminSwitchPrefs({ size: 1 }).size, ADMIN_SWITCH_LIMITS.size.min);
  assert.equal(normalizeAdminSwitchPrefs({ size: 999 }).size, ADMIN_SWITCH_LIMITS.size.max);
  assert.equal(
    normalizeAdminSwitchPrefs({ durationMs: 1 }).durationMs,
    ADMIN_SWITCH_LIMITS.durationMs.min,
  );
  assert.equal(
    normalizeAdminSwitchPrefs({ durationMs: 99999 }).durationMs,
    ADMIN_SWITCH_LIMITS.durationMs.max,
  );
  assert.equal(normalizeAdminSwitchPrefs({ enabled: 'off' }).enabled, false);
  assert.equal(normalizeAdminSwitchPrefs({ enabled: 'on' }).enabled, true);
  assert.equal(normalizeAdminSwitchPrefs({ size: 'abc' }).size, ADMIN_SWITCH_DEFAULTS.size);
  // 高度按比例推导，保持胶囊比例
  assert.equal(switchHeightFor(44), 25);
  assert.equal(switchHeightFor(ADMIN_SWITCH_LIMITS.size.min), 18);
});

test('开关偏好持久化、可关闭并应用到根元素', () => {
  memory.clear();
  const saved = saveAdminSwitchPrefs({ enabled: false, size: 52, durationMs: 320 });
  assert.deepEqual(saved, { enabled: false, size: 52, durationMs: 320 });
  assert.equal(memory.get(ADMIN_SWITCH_STORAGE_KEYS.enabled), 'off');
  assert.deepEqual(readAdminSwitchPrefs(), saved);

  // 越界值读取时收敛到边界
  memory.set(ADMIN_SWITCH_STORAGE_KEYS.size, '999');
  memory.set(ADMIN_SWITCH_STORAGE_KEYS.durationMs, '-5');
  assert.equal(readAdminSwitchPrefs().size, ADMIN_SWITCH_LIMITS.size.max);
  assert.equal(readAdminSwitchPrefs().durationMs, ADMIN_SWITCH_LIMITS.durationMs.min);

  const applied = applyAdminSwitchPrefs({ enabled: true, size: 48, durationMs: 240 });
  assert.deepEqual(applied, { enabled: true, size: 48, durationMs: 240 });
  assert.equal(docEl.dataset.adminSwitch, 'on');
  assert.equal(docEl.style.vars['--switch-w'], '48px');
  assert.equal(docEl.style.vars['--switch-h'], '27px');
  assert.equal(docEl.style.vars['--switch-dur'], '240ms');

  applyAdminSwitchPrefs({ enabled: false, size: 48, durationMs: 240 });
  assert.equal(docEl.dataset.adminSwitch, 'off');

  memory.clear();
  assert.deepEqual(readAdminSwitchPrefs(), ADMIN_SWITCH_DEFAULTS);
});

test('开关样式与入口挂载已生效', () => {
  const css = readFileSync(path.join(root, 'public/admin.css'), 'utf8');
  assert.match(css, /html\[data-admin-switch="on"\] input\[type="checkbox"\]/);
  assert.match(css, /appearance:\s*none/);
  assert.match(css, /--switch-w/);
  assert.match(css, /--switch-dur/);
  assert.match(css, /:checked::before\s*\{[^}]*translateX\(calc\(var\(--switch-w/);
  assert.match(css, /\.topbar-popover-trigger/);
  const picker = readFileSync(
    path.join(root, 'web/src/admin/components/AdminThemePicker.tsx'),
    'utf8',
  );
  assert.match(picker, /useAdminSwitch/);
  assert.match(picker, /苹果风格开关/);
  assert.match(picker, /TopbarPopover/);
  // 顶栏在 macOS 主题下带 backdrop-filter，面板必须 portal 到 body 才不会被内容盖住
  const popover = readFileSync(
    path.join(root, 'web/src/admin/components/TopbarPopover.tsx'),
    'utf8',
  );
  assert.match(popover, /createPortal/);
  assert.match(popover, /document\.body/);
  const main = readFileSync(path.join(root, 'web/src/admin/main.tsx'), 'utf8');
  assert.match(main, /applyAdminSwitchPrefs\(readAdminSwitchPrefs\(\)\)/);
});

test('涟漪安装器已挂载到管理端入口', () => {
  const ripple = readFileSync(path.join(root, 'web/src/admin/ripple.ts'), 'utf8');
  assert.match(ripple, /installAndroidRipple/);
  assert.match(ripple, /pointerdown/);
  assert.match(ripple, /dataset\.theme\?\.startsWith\('android'\)/);
  const main = readFileSync(path.join(root, 'web/src/admin/main.tsx'), 'utf8');
  assert.match(main, /installAndroidRipple\(\)/);
});

test('管理端入口包含首屏主题初始化脚本', () => {
  const html = readFileSync(path.join(root, 'web/admin.html'), 'utf8');
  assert.match(html, /admin-theme/);
  assert.match(html, /breeze-dark/);
  assert.match(html, /adwaita-dark/);
  assert.match(html, /macos-dark/);
  assert.match(html, /android-dark/);
  assert.match(html, /android-light/);
  assert.match(html, /document\.body\.dataset\.theme/);
  assert.match(html, /data-theme="macos-light"/);
  assert.match(html, /macos-light/);
});

test('管理端主题并入外观设置，顶栏显示后端端口', () => {
  const toolbar = readFileSync(
    path.join(root, 'web/src/admin/components/Toolbar.tsx'), 'utf8',
  );
  const picker = readFileSync(
    path.join(root, 'web/src/admin/components/AdminThemePicker.tsx'), 'utf8',
  );
  const css = readFileSync(path.join(root, 'public/admin.css'), 'utf8');
  assert.match(toolbar, /<AdminThemePicker inline \/>/, '主题选择器内嵌到外观设置');
  assert.doesNotMatch(toolbar, /<AdminThemePicker \/>/, '顶栏不再保留独立主题选择器');
  assert.match(toolbar, /appearance-menu-sep/, '外观设置面板含分隔线');
  assert.match(picker, /inline = false/, '主题选择器支持内嵌模式');
  assert.match(picker, /admin-theme-subsection/, '内嵌模式平铺开关外观参数');
  assert.match(toolbar, /version\?\.port/, '顶栏读取后端端口');
  assert.match(toolbar, /app-port/, '顶栏渲染端口徽标');
  assert.match(css, /\.app-port/, '端口徽标样式存在');
  assert.match(css, /\.admin-theme-picker\.inline/, '内嵌主题选择器样式存在');
});

test('React Buddy 组件预览已接入管理端与显示端入口', () => {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(pkg.devDependencies['@react-buddy/ide-toolbox'], '已声明 ide-toolbox devDependency');
  for (const file of ['web/src/admin/main.tsx', 'web/src/display/main.tsx']) {
    const src = readFileSync(path.join(root, file), 'utf8');
    assert.match(src, /import\('\.\.\/dev\/DevRoot'\)/, file + ' 开发模式加载 DevRoot');
    assert.match(src, /import\.meta\.env\.DEV/, file + ' 生产构建跳过 React Buddy');
  }
  const devRoot = readFileSync(path.join(root, 'web/src/dev/DevRoot.tsx'), 'utf8');
  assert.match(devRoot, /DevSupport/, 'DevRoot 使用 DevSupport');
  assert.match(devRoot, /ComponentPreviews/, 'DevRoot 注册组件预览');
  assert.match(devRoot, /useInitialHook=\{useInitial\}/, 'DevRoot 注册预览初始化钩子');
  const devIndex = readFileSync(path.join(root, 'web/src/dev/index.ts'), 'utf8');
  assert.match(devIndex, /lazy\(\(\) => import\('\.\/previews'\)\)/, '预览组件按需加载');
  assert.match(devIndex, /useInitial/, '导出 useInitial');
  const palette = readFileSync(path.join(root, 'web/src/dev/palette.tsx'), 'utf8');
  assert.match(palette, /@react-buddy\/ide-toolbox/, 'palette 使用 ide-toolbox');
  const previews = readFileSync(path.join(root, 'web/src/dev/previews.tsx'), 'utf8');
  assert.match(previews, /<Previews palette=\{<PaletteTree \/>\}/, 'previews 挂载 palette');
});

test('管理端菜单按项目/外观/课堂/系统分组，设置与功能面板分页', () => {
  const toolbar = readFileSync(path.join(root, 'web/src/admin/components/Toolbar.tsx'), 'utf8');
  assert.match(toolbar, /label="项目"/, '项目操作收进「项目」菜单');
  assert.match(toolbar, /label="外观设置"/, '保留外观设置入口');
  assert.match(toolbar, /label="课堂"/, '队员菜单与功能开关收进「课堂」');
  assert.match(toolbar, /label="系统"/, '存储与运行模式收进「系统」');
  assert.ok(!/btn small"[^>]*>\s*新建项目/.test(toolbar), '顶栏不再平铺新建项目按钮');
  assert.ok(!/btn small"[^>]*>\s*存储后端/.test(toolbar), '顶栏不再平铺存储后端按钮');

  const settingsDialog = readFileSync(
    path.join(root, 'web/src/admin/components/SettingsDialog.tsx'), 'utf8',
  );
  assert.match(settingsDialog, /\['layout', '布局'\]/, '显示设置分页改为布局');
  assert.match(settingsDialog, /\['content', '内容'\]/, '显示设置新增内容分页');
  assert.match(settingsDialog, /\['appearance', '卡片'\]/, '显示设置分页改为卡片');
  assert.match(settingsDialog, /\['font', '文字'\]/, '显示设置分页改为文字');
  assert.match(settingsDialog, /\['effect', '动效'\]/, '显示设置分页改为动效');
  assert.match(settingsDialog, /title="显示设置"/, '排版设置更名为显示设置');

  const settings = readFileSync(path.join(root, 'web/src/admin/settings/schema.ts'), 'utf8');
  assert.match(settings, /title: '卡片样式'/, '卡片样式独立分组');
  assert.match(settings, /title: '卡片布局与头像'/, '卡片布局独立分组');
  assert.match(settings, /title: '卡片尺寸与阴影'/, '卡片尺寸独立分组');
  assert.match(settings, /title: '卡片标签与颜色'/, '卡片标签独立分组');
  assert.match(settings, /title: '突显播放'/, '突显参数按播放/外观/时长拆分');
  assert.match(settings, /title: '突显外观'/);
  assert.match(settings, /title: '突显时长与预览'/);

  const features = readFileSync(path.join(root, 'web/src/admin/settings/featuresSchema.ts'), 'utf8');
  assert.match(features, /export const FEATURE_TABS/, '功能面板导出分页');
  assert.match(features, /\['score', '记分'\]/, '功能面板含记分页');
  assert.match(features, /\['display', '显示'\]/, '功能面板含显示页');
  assert.match(features, /\['data', '数据'\]/, '功能面板含数据页');
  assert.ok(!features.includes("k: 'countdownTheme'"), '功能面板不再混入倒计时长表单');
  assert.ok(!features.includes("id: 'dataTools'"), '数据工具已拆到独立对话框');
  const featuresDialog = readFileSync(
    path.join(root, 'web/src/admin/components/FeaturesDialog.tsx'), 'utf8',
  );
  assert.match(featuresDialog, /FEATURE_TABS/, '功能对话框渲染分页');

  const dataDialog = readFileSync(
    path.join(root, 'web/src/admin/components/DataDialog.tsx'), 'utf8',
  );
  assert.match(dataDialog, /title="数据与维护"/, '数据工具独立为数据与维护对话框');
  assert.match(dataDialog, /id: 'dataTools'/, '数据对话框渲染数据工具');
  assert.match(dataDialog, /id: 'logTools'/, '数据对话框渲染日志');
  assert.match(toolbar, /数据与维护/, '顶栏系统菜单提供数据与维护入口');

  assert.match(settings, /k: 'adminWindowManager'/, '显示设置提供窗口管理器开关');
  assert.match(settings, /k: 'adminWindowDock'/, '显示设置可关闭 Dock');
  assert.match(settings, /k: 'adminWindowAnimMs'/, '窗口动画时长可调');
  assert.match(settings, /k: 'adminWindowDockPosition'/, 'Dock 位置可配置');
  assert.match(settings, /k: 'adminWindowSnap'/, '窗口吸附可开关');
  assert.match(settings, /k: 'adminWindowSnapThreshold'/, '吸附距离可调');
  assert.match(settings, /k: 'adminWindowFullscreen'/, '全屏按钮可开关');
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(
    pkg.dependencies['@peijundev/libwebdialogshell-react'],
    '0.1.0',
    '窗口管理器使用独立 npm 包并固定版本',
  );
  const shell = readFileSync(
    path.join(root, 'web/src/admin/components/DialogShell.tsx'), 'utf8',
  );
  assert.match(shell, /from '@peijundev\/libwebdialogshell-react'/, 'DialogShell 改用独立窗口库');
  assert.match(shell, /<Window/, 'DialogShell 封装库的 Window');
  assert.ok(shell.includes('storageKey={`${storageKey}-rect`}'), '沿用旧窗口位置存储键');
  assert.match(shell, /className="settings-dialog"/, '保留业务窗口类名');
  assert.match(shell, /bodyClassName="settings-form"/, '保留业务表单类名');
  assert.ok(!shell.includes('registerWindow'), '不再自研窗口注册表');
  assert.ok(!shell.includes('toggleFullscreen'), '不再自研全屏逻辑');
  assert.ok(!shell.includes('dialog-snap-preview'), '不再自研分屏预览');
  assert.ok(!existsSync(path.join(root, 'web/src/admin/windowManager.tsx')), '旧窗口 store 已删除');
  assert.ok(
    !existsSync(path.join(root, 'web/src/admin/components/WindowDock.tsx')),
    '旧 Dock 组件已删除',
  );
  const app = readFileSync(path.join(root, 'web/src/admin/App.tsx'), 'utf8');
  assert.match(app, /WindowManagerProvider/, '管理端提供窗口管理器配置');
  assert.match(app, /config=\{windowConfig\}/, '窗口配置传给库 Provider');
  assert.match(app, /<Dock \/>/, '管理端挂载库 Dock');
  for (const key of [
    'adminWindowManager',
    'adminWindowDock',
    'adminWindowDockPosition',
    'adminWindowSnap',
    'adminWindowSnapThreshold',
    'adminWindowFullscreen',
    'adminWindowAnimMs',
  ]) {
    assert.ok(app.includes(key), `App 仍映射 ${key}`);
  }
  assert.match(
    readFileSync(path.join(root, 'public/admin.css'), 'utf8'),
    /settings-dialog\.wm-window \[data-wm-control='fullscreen'\]/,
    '预设主题下仍显示全屏按钮',
  );
  const css = readFileSync(path.join(root, 'public/admin.css'), 'utf8');
  assert.ok(!css.includes('.window-dock'), '旧 Dock 样式已删除');
  assert.ok(!css.includes('.dialog-header'), '旧标题栏样式已删除');
});
