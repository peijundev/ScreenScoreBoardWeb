import type { JSX } from 'react';
import type { Project } from '../../shared/types';
import FieldControl from '../settings/FieldControl';
import { useSettingsCtx } from '../hooks/useSettingsCtx';
import DialogShell from './DialogShell';

/** 数据与维护：从「功能开关」拆出，避免设置面板与数据操作混在一起。 */
export default function DataDialog({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}): JSX.Element {
  const ctx = useSettingsCtx(project);
  return (
    <DialogShell
      title="数据与维护"
      storageKey="dataDialog"
      defaultWidth={760}
      defaultHeight={620}
      onClose={onClose}
    >
      <div className="set-group">
        <h3>数据工具</h3>
        <FieldControl field={{ t: 'custom', id: 'dataTools' }} ctx={ctx} />
      </div>
      <div className="set-group">
        <h3>日志</h3>
        <FieldControl field={{ t: 'custom', id: 'logTools' }} ctx={ctx} />
      </div>
    </DialogShell>
  );
}
