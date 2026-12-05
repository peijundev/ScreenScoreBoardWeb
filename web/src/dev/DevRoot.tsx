import type { JSX } from 'react';
import { DevSupport } from '@react-buddy/ide-toolbox';
import { ComponentPreviews, useInitial } from './index';

/** 仅在 Vite dev 下动态加载，避免 React Buddy 工具包进入生产首屏包。 */
export function DevRoot({ children }: { children: JSX.Element }): JSX.Element {
  return (
    <DevSupport ComponentPreviews={ComponentPreviews} useInitialHook={useInitial}>
      {children}
    </DevSupport>
  );
}
