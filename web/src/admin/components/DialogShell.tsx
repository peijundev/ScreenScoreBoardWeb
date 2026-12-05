import { type JSX, type ReactNode } from 'react';
import { Window } from '@peijundev/libwebdialogshell-react';

interface Props {
  title: string;
  storageKey: string;
  resizable?: boolean;
  defaultWidth?: number;
  defaultHeight?: number;
  minWidth?: number;
  minHeight?: number;
  onClose: () => void;
  children: ReactNode;
}

/**
 * 管理端对话框外壳。
 * 拖动 / 缩放 / 最小化 / Dock / 吸附 / 全屏 / 几何持久化交给
 * @peijundev/libwebdialogshell-react，这里只保留旧 Props 与业务样式锚点。
 */
export default function DialogShell({
  title,
  storageKey,
  resizable = true,
  defaultWidth = 900,
  defaultHeight = 640,
  minWidth = 360,
  minHeight = 220,
  onClose,
  children,
}: Props): JSX.Element {
  return (
    <Window
      id={storageKey}
      title={title}
      storageKey={`${storageKey}-rect`}
      defaultWidth={defaultWidth}
      defaultHeight={defaultHeight}
      minWidth={minWidth}
      minHeight={minHeight}
      resizable={resizable}
      onClose={onClose}
      className="settings-dialog"
      bodyClassName="settings-form"
      autoFocus={false}
    >
      {children}
      <datalist id="system-font-list" />
    </Window>
  );
}
