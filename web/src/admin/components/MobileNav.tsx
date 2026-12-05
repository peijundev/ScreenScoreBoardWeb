import { useEffect, type JSX } from 'react';
import type { Project } from '../../shared/types';
import { useAppStore } from '../../shared/store';
import { useAuthStore, type AuthUser } from '../../shared/auth';
import { toast } from '../../shared/ui';
import { confirm, prompt } from './dialogs';
import AdminThemePicker from './AdminThemePicker';

export type MobileTab = 'preview' | 'people' | 'teams' | 'appearance' | 'more';

const TABS: Array<[MobileTab, string]> = [
  ['preview', '预览'],
  ['people', '人员'],
  ['teams', '团队'],
  ['appearance', '外观'],
  ['more', '更多'],
];

const roleLabel: Record<string, string> = {
  admin: '管理员',
  operator: '操作员',
  member: '队员',
  viewer: '只读',
};

interface Props {
  project: Project | null;
  projects: Project[];
  connected: boolean;
  user: AuthUser | null;
  authEnabled: boolean;
  openAccess?: boolean;
  isAdmin: boolean;
  canScore: boolean;
  tab: MobileTab;
  onTab: (tab: MobileTab) => void;
  onSelectProject: (id: string) => void;
  onOpenSettings: () => void;
  onOpenFeatures: () => void;
  onOpenData: () => void;
  onOpenAssets: () => void;
  onOpenTheme: () => void;
  onOpenStudio: () => void;
  onOpenAccount: () => void;
  onOpenStorage: () => void;
  onOpenMemberMenu: () => void;
}

export default function MobileNav({
  project,
  projects,
  connected,
  user,
  authEnabled,
  openAccess = false,
  isAdmin,
  canScore,
  tab,
  onTab,
  onSelectProject,
  onOpenSettings,
  onOpenFeatures,
  onOpenData,
  onOpenAssets,
  onOpenTheme,
  onOpenStudio,
  onOpenAccount,
  onOpenStorage,
  onOpenMemberMenu,
}: Props): JSX.Element {
  const sendOp = useAppStore((s) => s.sendOp);
  const logout = useAuthStore((s) => s.logout);
  const tabs = isAdmin ? TABS : TABS.filter(([value]) => value !== 'appearance');
  const undoCount = useAppStore((s) => (project ? (s.runtime?.undoCounts[project.id] ?? 0) : 0));
  useEffect(() => {
    if (!isAdmin && tab === 'appearance') onTab('people');
  }, [isAdmin, tab, onTab]);

  async function addProject(): Promise<void> {
    const name = await prompt({ title: '新建项目', label: '每个项目是一个独立积分榜', defaultValue: '新项目' });
    if (!name?.trim()) return;
    sendOp('addProject', { name: name.trim() })
      .then((res) => {
        const id = (res as { projectId?: string }).projectId;
        if (id) onSelectProject(id);
      })
      .catch((err: Error) => toast(err.message));
  }

  async function renameProject(): Promise<void> {
    if (!project) return;
    const name = await prompt({ title: '重命名项目', defaultValue: project.name });
    if (!name?.trim() || name.trim() === project.name) return;
    sendOp('renameProject', { projectId: project.id, name: name.trim() }).catch((err: Error) =>
      toast(err.message),
    );
  }

  async function deleteProject(): Promise<void> {
    if (!project) return;
    const ok = await confirm({
      title: '删除项目',
      message: '确定删除项目「' + project.name + '」？其中的人员与团队也会一并删除。',
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;
    sendOp('deleteProject', { projectId: project.id }).catch((err: Error) => toast(err.message));
  }

  return (
    <>
      <header className="mobile-topbar">
        <select
          className="project-select"
          value={project?.id ?? ''}
          onChange={(e) => onSelectProject(e.target.value)}
          disabled={user?.role === 'member'}
          title={user?.role === 'member' ? '队员账号跟随绑定项目' : '切换项目'}
        >
          {projects.length === 0 && <option value="">（无项目）</option>}
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {canScore && (
          <button
            className="btn small"
            type="button"
            disabled={!project || undoCount === 0 || project.settings.featureUndo === false}
            onClick={() => {
              if (!project) return;
              sendOp('undoScore', { projectId: project.id }).catch((err: Error) => toast(err.message));
            }}
          >
            撤销
          </button>
        )}
        <span
          className={'dot' + (connected ? '' : ' connecting')}
          title={connected ? '已连接' : '连接中…'}
        />
      </header>

      <div className="mobile-content">
        {tab === 'appearance' && isAdmin && (
          <section className="mobile-card">
            <h2>外观设置</h2>
            <button className="btn mobile-wide" type="button" onClick={onOpenSettings}>
              显示设置
            </button>
            <button className="btn mobile-wide" type="button" onClick={onOpenTheme}>
              主题编辑器
            </button>
            <button className="btn mobile-wide" type="button" onClick={onOpenStudio}>
              主题工作室
            </button>
          </section>
        )}

        {tab === 'more' && (
          <section className="mobile-card">
            {isAdmin && (
              <>
                <h2>项目</h2>
                <button className="btn mobile-wide" type="button" onClick={() => void addProject()}>
                  新建项目
                </button>
                <button className="btn mobile-wide" type="button" disabled={!project} onClick={() => void renameProject()}>
                  重命名当前项目
                </button>
                <button className="btn mobile-wide danger" type="button" disabled={!project} onClick={() => void deleteProject()}>
                  删除当前项目
                </button>
                <h2>课堂</h2>
                <button className="btn mobile-wide" type="button" onClick={onOpenMemberMenu} disabled={!project}>
                  人员菜单
                </button>
                <button className="btn mobile-wide" type="button" onClick={onOpenFeatures}>
                  功能开关
                </button>
              </>
            )}
            <h2>显示与资源</h2>
            <AdminThemePicker wide />
            {isAdmin && (
              <button className="btn mobile-wide" type="button" onClick={onOpenAssets} disabled={!project}>
                资源库
              </button>
            )}
            <a
              className="btn mobile-wide open-display"
              href={project ? '/display-v2?project=' + encodeURIComponent(project.id) : '/display-v2'}
              target="_blank"
              rel="noreferrer"
            >
              打开显示端
            </a>
            {isAdmin && (
              <>
                <h2>系统</h2>
                <button className="btn mobile-wide" type="button" onClick={onOpenStorage}>
                  存储后端
                </button>
                <button className="btn mobile-wide" type="button" onClick={onOpenData}>
                  数据与维护
                </button>
              </>
            )}
            {authEnabled && user && (
              <>
                <h2>账号</h2>
                <button className="btn mobile-wide" type="button" onClick={onOpenAccount}>
                  {openAccess
                    ? '开放模式 · 管理员'
                    : user.username + ' · ' + (roleLabel[user.role] || user.role)}
                </button>
                {!openAccess && (
                  <button
                    className="btn mobile-wide danger"
                    type="button"
                    onClick={() => {
                      void logout().catch((err: Error) => toast(err.message));
                    }}
                  >
                    退出登录
                  </button>
                )}
                {openAccess && (
                  <p className="hint">未启用登录：任何访问者都拥有管理员权限</p>
                )}
              </>
            )}
            {!authEnabled && <p className="hint">本机模式（未启用鉴权）</p>}
            {window.ssbShell?.returnToLauncher && (
              <>
                <h2>运行模式</h2>
                <button
                  className="btn mobile-wide"
                  type="button"
                  onClick={() => {
                    void window.ssbShell?.returnToLauncher?.()
                      .then((res) => {
                        if (!res.ok) toast(res.error || '切换失败');
                      })
                      .catch(() => undefined);
                  }}
                >
                  切换模式 / 返回欢迎页
                </button>
              </>
            )}
          </section>
        )}
      </div>

      <nav className="mobile-tabbar">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={'mobile-tab' + (tab === value ? ' active' : '')}
            onClick={() => onTab(value)}
          >
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}
