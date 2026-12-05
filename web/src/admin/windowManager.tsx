import {
  createContext,
  useContext,
  useSyncExternalStore,
  type JSX,
  type ReactNode,
} from 'react';

export type DockPosition = 'bottom' | 'left' | 'right';

export interface WindowManagerConfig {
  enabled: boolean;
  dock: boolean;
  animMs: number;
  position: DockPosition;
  /** 拖动标题栏到屏幕边缘时吸附 / 分屏。 */
  snap: boolean;
  snapThreshold: number;
  /** 标题栏显示全屏按钮。 */
  fullscreen: boolean;
  /** 拖动 Dock 后写回项目设置；未提供时 Dock 不可拖动。 */
  setPosition?: (position: DockPosition) => void;
}

export const WINDOW_MANAGER_DEFAULTS: WindowManagerConfig = {
  enabled: false,
  dock: false,
  animMs: 160,
  position: 'bottom',
  snap: false,
  snapThreshold: 48,
  fullscreen: false,
};

/** Dock 固定尺寸（px），最大化窗口据此为 Dock 预留空间。 */
export const DOCK_BOTTOM_SIZE = 56;
export const DOCK_SIDE_SIZE = 220;

const ConfigContext = createContext<WindowManagerConfig>(WINDOW_MANAGER_DEFAULTS);

export function WindowManagerProvider({
  value,
  children,
}: {
  value: WindowManagerConfig;
  children: ReactNode;
}): JSX.Element {
  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useWindowManagerConfig(): WindowManagerConfig {
  return useContext(ConfigContext);
}

export interface ManagedWindow {
  id: string;
  title: string;
  minimized: boolean;
  maximized: boolean;
  fullscreen: boolean;
  zIndex: number;
  /** 打开顺序，决定 Dock 中的排列。 */
  order: number;
  minimize: () => void;
  restore: () => void;
  focus: () => void;
}

let orderSeq = 0;
const windows = new Map<string, ManagedWindow>();
const listeners = new Set<() => void>();
let snapshot: ManagedWindow[] = [];

function rebuild(): void {
  snapshot = [...windows.values()].sort((a, b) => a.order - b.order);
  for (const listener of listeners) listener();
}

export function registerWindow(entry: Omit<ManagedWindow, 'order'>): void {
  const existing = windows.get(entry.id);
  windows.set(entry.id, { ...entry, order: existing ? existing.order : (orderSeq += 1) });
  rebuild();
}

export function updateWindow(id: string, patch: Partial<Omit<ManagedWindow, 'id' | 'order'>>): void {
  const current = windows.get(id);
  if (!current) return;
  windows.set(id, { ...current, ...patch });
  rebuild();
}

export function unregisterWindow(id: string): void {
  if (windows.delete(id)) rebuild();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ManagedWindow[] {
  return snapshot;
}

export function useManagedWindows(): ManagedWindow[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
