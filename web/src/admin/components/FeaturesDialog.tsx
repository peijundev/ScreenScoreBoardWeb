import { useState, type JSX } from 'react';
import type { Project } from '../../shared/types';
import { FEATURE_GROUPS, FEATURE_TABS, type FeatureTab } from '../settings/featuresSchema';
import FieldControl from '../settings/FieldControl';
import { useSettingsCtx } from '../hooks/useSettingsCtx';
import DialogShell from './DialogShell';

export default function FeaturesDialog({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}): JSX.Element {
  const ctx = useSettingsCtx(project);
  const [tab, setTab] = useState<FeatureTab>('score');
  const groups = FEATURE_GROUPS.filter((group) => group.tab === tab);

  return (
    <DialogShell
      title="功能开关"
      storageKey="featuresDialog"
      defaultWidth={900}
      defaultHeight={700}
      onClose={onClose}
    >
      <div className="settings-tabs">
        {FEATURE_TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={tab === value ? 'active' : ''}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {groups.map((group) => (
        <div className="set-group" key={group.title}>
          <h3>{group.title}</h3>
          {group.fields.map((field, index) => (
            <FieldControl key={field.t === 'custom' ? field.id : field.k + ':' + index} field={field} ctx={ctx} />
          ))}
        </div>
      ))}
    </DialogShell>
  );
}
