import { useState, type JSX } from 'react';
import type { Project } from '../../shared/types';
import type { SettingsTab } from '../settings/types';
import { SETTINGS_GROUPS } from '../settings/schema';
import FieldControl from '../settings/FieldControl';
import { useSettingsCtx } from '../hooks/useSettingsCtx';
import DialogShell from './DialogShell';

const TABS: Array<[SettingsTab, string]> = [
  ['layout', '布局'],
  ['content', '内容'],
  ['appearance', '卡片'],
  ['font', '文字'],
  ['effect', '动效'],
];

export default function SettingsDialog({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}): JSX.Element {
  const ctx = useSettingsCtx(project);
  const [tab, setTab] = useState<SettingsTab>('layout');
  const groups = SETTINGS_GROUPS.filter(
    (group) => group.tab === tab && (!group.visible || group.visible(project.settings)),
  );

  return (
    <DialogShell
      title="显示设置"
      storageKey="settingsDialog"
      resizable={project.settings.featureSettingsResize !== false}
      defaultWidth={920}
      defaultHeight={680}
      onClose={onClose}
    >
      <div className="settings-tabs">
        {TABS.map(([value, label]) => (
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
      {tab === 'content' && (
        <p className="hint">
          这里调整已启用功能的参数；时钟、倒计时、排行榜、跑马灯、欢迎幕布、轮播与团队 PK 的启用开关在「课堂 → 功能开关 → 显示」。
        </p>
      )}
      {groups.map((group) => (
        <div className={'set-group' + (group.advanced ? ' advanced' : '')} key={group.title}>
          <h3>{group.title}</h3>
          {group.fields
            .filter((field) => !field.visible || field.visible(project.settings))
            .map((field, index) => (
              <FieldControl
                key={field.t === 'custom' ? field.id : field.k + ':' + index}
                field={field}
                ctx={ctx}
              />
            ))}
        </div>
      ))}
    </DialogShell>
  );
}
