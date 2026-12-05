import { useEffect, useState, type CSSProperties, type JSX, type PointerEvent as ReactPointerEvent } from 'react';
import {
  useManagedWindows,
  useWindowManagerConfig,
  type DockPosition,
} from '../windowManager';

function nearestDockPosition(x: number, y: number): DockPosition {
  const left = x;
  const right = window.innerWidth - x;
  const bottom = window.innerHeight - y;
  const nearest = Math.min(left, right, bottom);
  if (nearest === bottom) return 'bottom';
  return left < right ? 'left' : 'right';
}

/**
 * 桌面端窗口 Dock：
 * - 显示全部打开的窗口，可还原最小化窗口或把窗口提到前台。
 * - 按住左侧拖动手柄可把 Dock 拖到左 / 右 / 底部，松手后吸附到最近边缘并写回项目设置。
 */
export default function WindowDock(): JSX.Element | null {
  const config = useWindowManagerConfig();
  const windows = useManagedWindows();
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!drag) return undefined;
    function onMove(event: PointerEvent): void {
      setOffset({ x: event.clientX - drag!.x, y: event.clientY - drag!.y });
    }
    function onUp(event: PointerEvent): void {
      const position = nearestDockPosition(event.clientX, event.clientY);
      setDrag(null);
      setOffset({ x: 0, y: 0 });
      config.setPosition?.(position);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag, config]);

  if (!config.enabled || !config.dock || windows.length === 0) return null;
  // 全屏窗口独占屏幕；最小化后恢复显示 Dock，保证还能还原。
  if (windows.some((item) => item.fullscreen && !item.minimized)) return null;

  const visible = windows.filter((item) => !item.minimized);
  const activeId = visible.length
    ? visible.reduce((top, item) => (item.zIndex > top.zIndex ? item : top)).id
    : null;

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>): void {
    if (!config.setPosition) return;
    event.preventDefault();
    setOffset({ x: 0, y: 0 });
    setDrag({ x: event.clientX, y: event.clientY });
  }

  const style = {
    '--dock-dx': `${offset.x}px`,
    '--dock-dy': `${offset.y}px`,
    '--wm-anim': `${config.animMs}ms`,
  } as CSSProperties;

  return (
    <div
      className={
        'window-dock dock-' + config.position + (drag ? ' is-dragging' : '')
      }
      style={style}
      role="toolbar"
      aria-label="窗口 Dock"
    >
      <button
        className="window-dock-grip"
        type="button"
        title="拖动 Dock 到左 / 右 / 底部"
        aria-label="拖动 Dock"
        disabled={!config.setPosition}
        onPointerDown={startDrag}
      >
        ⠿
      </button>
      {windows.map((item) => (
        <button
          key={item.id}
          type="button"
          className={
            'window-dock-item'
            + (item.minimized ? ' is-minimized' : '')
            + (item.id === activeId ? ' is-active' : '')
          }
          title={item.minimized ? `还原 ${item.title}` : `切换到 ${item.title}`}
          onClick={() => {
            if (item.minimized) item.restore();
            else item.focus();
          }}
        >
          <span className="window-dock-dot" aria-hidden="true" />
          <span className="window-dock-title">{item.title}</span>
          {item.minimized && <span className="window-dock-state">已最小化</span>}
        </button>
      ))}
      {visible.length > 0 && (
        <button
          className="window-dock-item window-dock-desktop"
          type="button"
          title="最小化所有窗口"
          onClick={() => visible.forEach((item) => item.minimize())}
        >
          显示桌面
        </button>
      )}
    </div>
  );
}
