# React Buddy

本目录用于 WebStorm / IntelliJ 的 React Buddy 插件（组件面板与组件预览）。

- `palette.tsx`：组件面板，可通过 IDE 的「Add to React Palette」向其中添加组件。
- `previews.tsx`：组件预览列表，可通过 IDE 的「Add preview」添加 `<ComponentPreview path="...">`。
- `useInitial.ts`：预览初始化钩子。当前预览不依赖登录 / WebSocket。
- `index.ts`：入口导出，管理端与显示端入口都用 `DevSupport` 包裹。

如果预览需要真实项目数据，可在 `useInitial.ts` 中发起请求并返回 `{ loading, error }`；
也可以在 `previews.tsx` 中给组件传入固定的 mock props。

依赖：`@react-buddy/ide-toolbox`（devDependency）。
