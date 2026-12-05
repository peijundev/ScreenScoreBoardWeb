import { ComponentPreview, Previews } from '@react-buddy/ide-toolbox';
import { PaletteTree } from './palette';
import DialogShell from '../admin/components/DialogShell';

/**
 * React Buddy 组件预览列表。
 * 在 IDE 中用「Add preview」会往这里追加 <ComponentPreview path="...">。
 */
const ComponentPreviews = () => (
  <Previews palette={<PaletteTree />}>
    <ComponentPreview path="/DialogShell">
      <DialogShell
        title="DialogShell 预览"
        storageKey="react-buddy-dialog-preview"
        onClose={() => undefined}
      >
        <div style={{ padding: 16 }}>DialogShell 内容</div>
      </DialogShell>
    </ComponentPreview>
  </Previews>
);

export default ComponentPreviews;
