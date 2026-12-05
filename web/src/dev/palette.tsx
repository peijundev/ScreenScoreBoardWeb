import { Category, Component, Palette, Variant } from '@react-buddy/ide-toolbox';

/** React Buddy 组件面板；可通过 IDE 的「Add to React Palette」继续添加项目组件。 */
export const PaletteTree = () => (
  <Palette>
    <Category name="App">
      <Component name="Loader">
        <Variant>
          <ExampleLoaderComponent />
        </Variant>
      </Component>
    </Category>
  </Palette>
);

export function ExampleLoaderComponent() {
  return <span>加载中…</span>;
}
