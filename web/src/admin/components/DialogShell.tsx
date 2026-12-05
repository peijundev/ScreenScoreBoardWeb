import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type JSX,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useMediaQuery } from '../hooks/useMediaQuery';
import {
  DOCK_BOTTOM_SIZE,
  DOCK_SIDE_SIZE,
  registerWindow,
  unregisterWindow,
  useWindowManagerConfig,
} from '../windowManager';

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

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
type SnapZone = 'left' | 'right' | 'top' | 'bottom';

type DragState =
  | { mode: 'move'; x: number; y: number; start: Rect }
  | { mode: 'resize'; dir: ResizeDir; x: number; y: number; start: Rect };

const RESIZE_DIRS: ResizeDir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const MIN_WIDTH = 360;
const MIN_HEIGHT = 220;
const EDGE = 120;
let topZIndex = 1000;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function offsetFor(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return (Math.abs(hash) % 7) * 26;
}

function readRect(
  key: string,
  width: number,
  height: number,
  minWidth: number,
  minHeight: number,
): Rect {
  const viewportWidth = (typeof window !== 'undefined' && window.innerWidth) || 1280;
  const viewportHeight = (typeof window !== 'undefined' && window.innerHeight) || 800;
  const maxWidth = Math.max(minWidth, viewportWidth - 16);
  const maxHeight = Math.max(minHeight, viewportHeight - 16);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Rect>;
      if (Number.isFinite(parsed.left) && Number.isFinite(parsed.top)) {
        const w = clamp(Number(parsed.width) || width, minWidth, maxWidth);
        const h = clamp(Number(parsed.height) || height, minHeight, maxHeight);
        return {
          left: clamp(Number(parsed.left), -(w - EDGE), Math.max(0, viewportWidth - EDGE)),
          top: clamp(Number(parsed.top), 0, Math.max(0, viewportHeight - 40)),
          width: w,
          height: h,
        };
      }
    }
  } catch {
    // ignore
  }
  const offset = offsetFor(key);
  return {
    left: clamp(60 + offset, 0, Math.max(0, viewportWidth - minWidth)),
    top: clamp(70 + offset, 0, Math.max(0, viewportHeight - minHeight)),
    width: Math.max(minWidth, Math.min(width, viewportWidth - 16)),
    height: Math.max(minHeight, Math.min(height, viewportHeight - 16)),
  };
}

/** 可拖动 / 八方向缩放 / 多窗口可同时打开的设置窗口。 */
export default function DialogShell({
  title,
  storageKey,
  resizable = true,
  defaultWidth = 900,
  defaultHeight = 640,
  minWidth = MIN_WIDTH,
  minHeight = MIN_HEIGHT,
  onClose,
  children,
}: Props): JSX.Element | null {
  const mobile = useMediaQuery('(max-width: 860px)');
  const windowManager = useWindowManagerConfig();
  const managed = windowManager.enabled && !mobile;
  const instanceId = useId();
  const [minimized, setMinimized] = useState(false);
  const [rect, setRect] = useState<Rect>(() =>
    readRect(
      storageKey + '-rect',
      Math.min(defaultWidth, window.innerWidth - 40),
      defaultHeight,
      minWidth,
      minHeight,
    ),
  );
  const [maximized, setMaximized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [snapped, setSnapped] = useState(false);
  const [snapPreview, setSnapPreview] = useState<SnapZone | null>(null);
  const [dragging, setDragging] = useState(false);
  const [zIndex, setZIndex] = useState(() => {
    topZIndex += 1;
    return topZIndex;
  });
  const zRef = useRef(zIndex);
  const restoreRef = useRef<Rect | null>(null);
  const snapRestoreRef = useRef<Rect | null>(null);
  const snapPreviewRef = useRef<SnapZone | null>(null);
  const fullscreenRestoreRef = useRef<{ rect: Rect; maximized: boolean; snapped: boolean } | null>(null);
  const drag = useRef<DragState | null>(null);
  const frameRef = useRef<number | null>(null);
  const pendingRef = useRef<Rect | null>(null);

  const bringToFront = useCallback((): void => {
    if (zRef.current >= topZIndex) return;
    topZIndex += 1;
    zRef.current = topZIndex;
    setZIndex(topZIndex);
  }, []);

  const minimizeWindow = useCallback((): void => {
    setMinimized(true);
  }, []);

  const restoreWindow = useCallback((): void => {
    setMinimized(false);
    bringToFront();
  }, [bringToFront]);

  /** 可用工作区：扣掉 Dock 占用的边。 */
  const workArea = useCallback((): Rect => {
    const dock = managed && windowManager.dock;
    const left = dock && windowManager.position === 'left' ? DOCK_SIDE_SIZE : 0;
    const right = dock && windowManager.position === 'right' ? DOCK_SIDE_SIZE : 0;
    const bottom = dock && windowManager.position === 'bottom' ? DOCK_BOTTOM_SIZE : 0;
    return {
      left,
      top: 0,
      width: Math.max(minWidth, window.innerWidth - left - right),
      height: Math.max(minHeight, window.innerHeight - bottom),
    };
  }, [managed, windowManager.dock, windowManager.position, minWidth, minHeight]);

  const maximizedRect = useCallback((): Rect => {
    const area = workArea();
    return {
      left: area.left + 8,
      top: 8,
      width: Math.max(minWidth, area.width - 16),
      height: Math.max(minHeight, area.height - 16),
    };
  }, [workArea, minWidth, minHeight]);

  const snapRect = useCallback((zone: SnapZone): Rect => {
    const area = workArea();
    if (zone === 'left') {
      return { left: area.left, top: area.top, width: area.width / 2, height: area.height };
    }
    if (zone === 'right') {
      return {
        left: area.left + area.width / 2,
        top: area.top,
        width: area.width / 2,
        height: area.height,
      };
    }
    if (zone === 'bottom') {
      return {
        left: area.left,
        top: area.top + area.height / 2,
        width: area.width,
        height: area.height / 2,
      };
    }
    return area;
  }, [workArea]);

  const snapZoneFor = useCallback((x: number, y: number): SnapZone | null => {
    if (!managed || !windowManager.snap || maximized || fullscreen) return null;
    const threshold = Math.min(160, Math.max(12, windowManager.snapThreshold));
    const candidates: Array<[SnapZone, number]> = [
      ['left', x],
      ['right', window.innerWidth - x],
      ['top', y],
      ['bottom', window.innerHeight - y],
    ];
    candidates.sort((a, b) => a[1] - b[1]);
    const [zone, distance] = candidates[0];
    return distance <= threshold ? zone : null;
  }, [managed, windowManager.snap, windowManager.snapThreshold, maximized, fullscreen]);

  const applySnap = useCallback((zone: SnapZone): void => {
    snapRestoreRef.current = rect;
    setSnapPreview(null);
    snapPreviewRef.current = null;
    if (zone === 'top') {
      setRect(maximizedRect());
      setMaximized(true);
      setSnapped(false);
      return;
    }
    setRect(snapRect(zone));
    setMaximized(false);
    setSnapped(true);
  }, [rect, maximizedRect, snapRect]);

  const toggleFullscreen = useCallback((): void => {
    if (!managed || !windowManager.fullscreen) return;
    if (fullscreen) {
      const previous = fullscreenRestoreRef.current;
      fullscreenRestoreRef.current = null;
      setFullscreen(false);
      if (previous) {
        setRect(previous.rect);
        setMaximized(previous.maximized);
        setSnapped(previous.snapped);
      }
      return;
    }
    fullscreenRestoreRef.current = { rect, maximized, snapped };
    setFullscreen(true);
    setMaximized(false);
    setSnapped(false);
    setSnapPreview(null);
    snapPreviewRef.current = null;
  }, [managed, windowManager.fullscreen, fullscreen, rect, maximized, snapped]);

  useEffect(() => {
    if (!fullscreen) return undefined;
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') toggleFullscreen();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, toggleFullscreen]);

  // 关闭窗口管理器时立即还原，避免窗口停留在「已最小化」但 Dock 已消失的状态。
  useEffect(() => {
    if (!managed) setMinimized(false);
  }, [managed]);

  useEffect(() => {
    if (!managed) {
      unregisterWindow(instanceId);
      return undefined;
    }
    registerWindow({
      id: instanceId,
      title,
      minimized,
      maximized,
      fullscreen,
      zIndex,
      minimize: minimizeWindow,
      restore: restoreWindow,
      focus: bringToFront,
    });
    return () => unregisterWindow(instanceId);
  }, [
    managed,
    instanceId,
    title,
    minimized,
    maximized,
    fullscreen,
    zIndex,
    minimizeWindow,
    restoreWindow,
    bringToFront,
  ]);

  useEffect(() => {
    // 移动端全屏，不把手机尺寸写进桌面记忆；最大化尺寸也不写入。
    if (mobile || maximized || fullscreen || snapped) return;
    try {
      localStorage.setItem(storageKey + '-rect', JSON.stringify(rect));
    } catch {
      // ignore
    }
  }, [rect, storageKey, mobile, maximized, fullscreen, snapped]);

  useEffect(() => {
    if (mobile) drag.current = null;
  }, [mobile]);

  useEffect(() => {
    function schedule(next: Rect): void {
      pendingRef.current = next;
      if (frameRef.current != null) return;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        if (pendingRef.current) setRect(pendingRef.current);
      });
    }

    function onMove(e: PointerEvent): void {
      const d = drag.current;
      if (!d || mobile) return;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      if (d.mode === 'move') {
        schedule({
          ...d.start,
          left: clamp(d.start.left + e.clientX - d.x, -(d.start.width - EDGE), viewportWidth - EDGE),
          top: clamp(d.start.top + e.clientY - d.y, 0, viewportHeight - 40),
        });
        const zone = snapZoneFor(e.clientX, e.clientY);
        if (snapPreviewRef.current !== zone) {
          snapPreviewRef.current = zone;
          setSnapPreview(zone);
        }
        return;
      }

      if (snapPreviewRef.current) {
        snapPreviewRef.current = null;
        setSnapPreview(null);
      }

      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      let left = d.start.left;
      let top = d.start.top;
      let width = d.start.width;
      let height = d.start.height;
      const maxWidth = Math.max(minWidth, viewportWidth - 16);
      const maxHeight = Math.max(minHeight, viewportHeight - 16);

      if (d.dir.includes('e')) width = clamp(d.start.width + dx, minWidth, maxWidth);
      if (d.dir.includes('s')) height = clamp(d.start.height + dy, minHeight, maxHeight);
      if (d.dir.includes('w')) {
        const nextWidth = clamp(
          d.start.width - dx,
          minWidth,
          Math.max(minWidth, d.start.left + d.start.width),
        );
        left = d.start.left + d.start.width - nextWidth;
        width = nextWidth;
      }
      if (d.dir.includes('n')) {
        const nextHeight = clamp(
          d.start.height - dy,
          minHeight,
          Math.max(minHeight, d.start.top + d.start.height),
        );
        top = d.start.top + d.start.height - nextHeight;
        height = nextHeight;
      }

      width = Math.min(width, Math.max(minWidth, viewportWidth - left - 8));
      height = Math.min(height, Math.max(minHeight, viewportHeight - top - 8));
      left = clamp(left, -(width - EDGE), Math.max(0, viewportWidth - EDGE));
      top = clamp(top, 0, Math.max(0, viewportHeight - 40));
      schedule({ left, top, width, height });
    }

    function onUp(): void {
      if (!drag.current && !pendingRef.current) return;
      const finished = drag.current;
      const zone = snapPreviewRef.current;
      drag.current = null;
      setDragging(false);
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      if (pendingRef.current) {
        const next = pendingRef.current;
        pendingRef.current = null;
        setRect(next);
      }
      if (finished?.mode === 'move' && zone) applySnap(zone);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [mobile, minWidth, minHeight, snapZoneFor, applySnap]);

  function startMove(e: ReactPointerEvent<HTMLElement>): void {
    if (mobile || maximized || fullscreen) return;
    if ((e.target as HTMLElement).closest('button')) return;
    bringToFront();
    let start = rect;
    // 从贴边 / 分屏状态拖动时先还原到吸附前的尺寸。
    if (snapped && snapRestoreRef.current) {
      start = snapRestoreRef.current;
      setRect(start);
      setSnapped(false);
    }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    drag.current = { mode: 'move', x: e.clientX, y: e.clientY, start };
    setDragging(true);
    e.preventDefault();
  }

  function startResize(e: ReactPointerEvent<HTMLElement>, dir: ResizeDir): void {
    if (mobile || maximized || fullscreen) return;
    if (snapped) {
      setSnapped(false);
      snapRestoreRef.current = null;
    }
    bringToFront();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    drag.current = { mode: 'resize', dir, x: e.clientX, y: e.clientY, start: rect };
    setDragging(true);
    e.preventDefault();
    e.stopPropagation();
  }

  // Dock 换边或关闭时，已最大化的窗口跟着重新占满可用区域。
  useEffect(() => {
    if (!maximized || !managed) return;
    setRect(maximizedRect());
  }, [maximized, managed, maximizedRect]);

  function toggleMaximize(): void {
    if (mobile || fullscreen) return;
    if (maximized) {
      if (restoreRef.current) setRect(restoreRef.current);
      setMaximized(false);
      return;
    }
    restoreRef.current = snapped && snapRestoreRef.current ? snapRestoreRef.current : rect;
    setSnapped(false);
    setRect(maximizedRect());
    setMaximized(true);
  }

  if (minimized && managed) return null;

  const previewRect = snapPreview ? snapRect(snapPreview) : null;

  return (
    <>
    <div
      className={
        'settings-dialog' +
        (mobile ? ' dialog-mobile' : '') +
        (dragging ? ' dragging' : '') +
        (maximized ? ' dialog-maximized' : '') +
        (snapped ? ' dialog-snapped' : '') +
        (fullscreen ? ' dialog-fullscreen' : '') +
        (managed ? ' wm-managed' : '')
      }
      style={
        mobile
          ? { display: 'flex', flexDirection: 'column', zIndex }
          : fullscreen
            ? {
                display: 'flex',
                flexDirection: 'column',
                left: 0,
                top: 0,
                width: '100vw',
                height: '100vh',
                zIndex,
                ['--wm-anim' as string]: windowManager.animMs + 'ms',
              }
            : {
                display: 'flex',
                flexDirection: 'column',
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                zIndex,
                ['--wm-anim' as string]: windowManager.animMs + 'ms',
              }
      }
      onPointerDown={bringToFront}
    >
      {!mobile && !fullscreen && resizable && !maximized && RESIZE_DIRS.map((dir) => (
        <div
          key={dir}
          className={`dialog-resize-handle dialog-resize-${dir}`}
          title="拖动调整窗口大小"
          onPointerDown={(e) => startResize(e, dir)}
        />
      ))}
      <header
        className="dialog-header"
        onPointerDown={startMove}
        onDoubleClick={mobile ? undefined : toggleMaximize}
        title={mobile ? undefined : '拖动标题栏移动；双击最大化 / 还原'}
      >
        <h2>{title}</h2>
        <div className="dialog-window-controls">
          {managed && (
            <>
              <button
                className="dialog-window-btn"
                type="button"
                title="最小化到 Dock"
                aria-label="最小化"
                onClick={minimizeWindow}
              >
                ─
              </button>
              {windowManager.fullscreen && (
                <button
                  className="dialog-window-btn"
                  type="button"
                  title={fullscreen ? '退出全屏（Esc）' : '全屏'}
                  aria-label={fullscreen ? '退出全屏' : '全屏'}
                  onClick={toggleFullscreen}
                >
                  {fullscreen ? '⛉' : '⛶'}
                </button>
              )}
              {!fullscreen && (
                <button
                  className="dialog-window-btn"
                  type="button"
                  title={maximized ? '还原窗口' : '最大化'}
                  aria-label={maximized ? '还原' : '最大化'}
                  onClick={toggleMaximize}
                >
                  {maximized ? '❐' : '□'}
                </button>
              )}
            </>
          )}
          <button className="btn small dialog-close" type="button" onClick={onClose}>
            关闭
          </button>
        </div>
      </header>
      <div className="settings-form">{children}</div>
      <datalist id="system-font-list" />
    </div>
    {snapPreview && previewRect && createPortal(
      <div
        className={'dialog-snap-preview snap-' + snapPreview}
        style={{
          left: previewRect.left,
          top: previewRect.top,
          width: previewRect.width,
          height: previewRect.height,
        }}
        aria-hidden="true"
      />,
      document.body,
    )}
    </>
  );
}
