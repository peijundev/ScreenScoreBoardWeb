import { useEffect, useRef, useState, type JSX } from 'react';
import type { Project } from '../../shared/types';
import { useAppStore } from '../../shared/store';
import { useAuthStore, type AuthUser } from '../../shared/auth';
import { toast } from '../../shared/ui';
import { confirm, prompt } from './dialogs';
import SoundQuickMenu from './SoundQuickMenu';
import AdminThemePicker from './AdminThemePicker';
import TopbarPopover from './TopbarPopover';

interface Props {
  project: Project | null;
  projects: Project[];
  connected: boolean;
  user: AuthUser | null;
  authEnabled: boolean;
  openAccess?: boolean;
  isAdmin: boolean;
  canScore: boolean;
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

const roleLabel: Record<string, string> = {
  admin: '管理员',
  operator: '操作员',
  member: '队员',
  viewer: '只读',
};

interface VersionInfo {
  version: string;
  finalForTechStack?: boolean;
  frontend?: 'react' | 'missing';
  /** 当前请求实际连到的后端端口；Electron 本地模式为随机端口。 */
  port?: number;
}

export default function Toolbar({
  project,
  projects,
  connected,
  user,
  authEnabled,
  openAccess = false,
  isAdmin,
  canScore,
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
  const undoCount = useAppStore((s) =>
    project ? (s.runtime?.undoCounts[project.id] ?? 0) : 0,
  );
  const [version, setVersion] = useState<VersionInfo | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    fetch('/api/version')
      .then((r) => (r.ok ? r.json() : null))
      .then((info: VersionInfo | null) => setVersion(info))
      .catch(() => {});
  }, []);

  async function addProject(): Promise<void> {
    const name = await prompt({
      title: '新建项目',
      label: '每个项目是一个独立积分榜',
      defaultValue: '新项目',
    });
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
    <header className="topbar">
      <h1>管理控制台</h1>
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
      {isAdmin && (
        <>
          <TopbarPopover label="项目" title="新建、重命名或删除项目" closeOnSelect>
            <button className="appearance-menu-item" type="button" onClick={() => { void addProject(); }}>
              新建项目
            </button>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={() => { void renameProject(); }}
            >
              重命名当前项目
            </button>
            <button
              className="appearance-menu-item danger"
              type="button"
              disabled={!project}
              onClick={() => { void deleteProject(); }}
            >
              删除当前项目
            </button>
          </TopbarPopover>
          <TopbarPopover
            label="外观设置"
            title="管理端主题、显示排版、主题编辑与资源"
            closeOnSelect
          >
            <AdminThemePicker inline />
            <div className="appearance-menu-sep" />
            <span className="topbar-popover-title">显示外观</span>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={onOpenSettings}
            >
              显示设置
            </button>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={onOpenTheme}
            >
              主题编辑器
            </button>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={onOpenStudio}
            >
              主题工作室
            </button>
            <div className="appearance-menu-sep" />
            <span className="topbar-popover-title">资源与音效</span>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={onOpenAssets}
            >
              资源库
            </button>
            {project && <SoundQuickMenu project={project} inline />}
          </TopbarPopover>
          <TopbarPopover label="课堂" title="队员按钮、抢答规则与功能开关" closeOnSelect>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={onOpenMemberMenu}
            >
              人员菜单
            </button>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={onOpenFeatures}
            >
              功能开关
            </button>
          </TopbarPopover>
          <TopbarPopover label="系统" title="存储后端与运行模式" closeOnSelect>
            <button className="appearance-menu-item" type="button" onClick={onOpenStorage}>
              存储后端
            </button>
            <button
              className="appearance-menu-item"
              type="button"
              disabled={!project}
              onClick={onOpenData}
            >
              数据与维护
            </button>
            {window.ssbShell?.returnToLauncher && (
              <button
                className="appearance-menu-item"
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
            )}
          </TopbarPopover>
        </>
      )}
      {canScore && (
        <button
          className="btn small"
          type="button"
          title="撤销上一步记分"
          disabled={!project || undoCount === 0 || project.settings.featureUndo === false}
          onClick={() => {
            if (!project) return;
            sendOp('undoScore', { projectId: project.id }).catch((err: Error) => toast(err.message));
          }}
        >
          撤销记分
        </button>
      )}
      {authEnabled && user && (
        <TopbarPopover
          label={openAccess ? '开放模式' : user.username}
          title={openAccess ? '开放模式：未启用登录，点击管理访问控制' : '账号与安全'}
          closeOnSelect
        >
          <p className="hint topbar-popover-user">
            {openAccess
              ? '开放模式 · 所有访问者拥有管理员权限'
              : user.username + ' · ' + (roleLabel[user.role] || user.role)}
          </p>
          <button className="appearance-menu-item" type="button" onClick={onOpenAccount}>
            账号与安全
          </button>
          {!isAdmin && window.ssbShell?.returnToLauncher && (
            <button
              className="appearance-menu-item"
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
          )}
          {!openAccess && (
            <button
              className="appearance-menu-item danger"
              type="button"
              onClick={() => {
                void logout().catch((err: Error) => toast(err.message));
              }}
            >
              退出登录
            </button>
          )}
        </TopbarPopover>
      )}
      {!authEnabled && <span className="hint">本机模式</span>}
      <span className="conn-status" title={connected ? '实时连接正常' : '与服务器断开'}>
        <span
          id="conn-dot"
          className={'dot' + (connected ? '' : ' connecting')}
        />
        <span>{connected ? '已连接' : '断开'}</span>
      </span>
      {version?.port ? (
        <span className="app-port" title={'当前后端服务端口：' + version.port}>
          端口 {version.port}
        </span>
      ) : null}
      {version && (
        <span
          className="app-version"
          title={
            version.frontend === 'react'
              ? '当前使用 React 前端（public/v2）'
              : '未检测到 React 构建产物，请先执行 npm run build:web'
          }
        >
          v{version.version}
        </span>
      )}
      <a
        className="btn small primary open-display"
        href={project ? '/display-v2?project=' + encodeURIComponent(project.id) : '/display-v2'}
        target="_blank"
        rel="noreferrer"
      >
        打开显示端
      </a>
    </header>
  );
}
