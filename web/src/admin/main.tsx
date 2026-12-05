import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@peijundev/libwebdialogshell-react/styles.css';
import App from './App';
import AuthGate from './auth/AuthGate';
import { installAndroidRipple } from './ripple';
import { applyAdminSwitchPrefs, readAdminSwitchPrefs } from '../shared/adminSwitch';

// 首屏先应用开关外观，避免复选框在 React 挂载前闪一下原生样式
applyAdminSwitchPrefs(readAdminSwitchPrefs());
installAndroidRipple();

const root = createRoot(document.getElementById('root') as HTMLElement);
const tree = (
  <StrictMode>
    <AuthGate>
      <App />
    </AuthGate>
  </StrictMode>
);
if (import.meta.env.DEV) {
  // React Buddy 仅在 IDE 开发预览时加载，不进入生产首屏包
  void import('../dev/DevRoot')
    .then(({ DevRoot }) => root.render(<DevRoot>{tree}</DevRoot>))
    .catch(() => root.render(tree));
} else {
  root.render(tree);
}
