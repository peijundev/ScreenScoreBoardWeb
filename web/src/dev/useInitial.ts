import { useState } from 'react';
import type { InitialHookStatus } from '@react-buddy/ide-toolbox';

/**
 * React Buddy 预览初始化钩子。
 * 预览不需要登录 / WebSocket；这里直接返回完成状态。
 * 如果以后预览需要预置数据，可在这里做异步初始化并返回 loading/error。
 */
export const useInitial = (): InitialHookStatus => {
  const [status] = useState<InitialHookStatus>({ loading: false, error: false });
  return status;
};
