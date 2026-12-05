import type { Field } from './types';

export type FeatureTab = 'score' | 'display' | 'data';

export const FEATURE_TABS: Array<[FeatureTab, string]> = [
  ['score', '记分'],
  ['display', '显示'],
  ['data', '数据'],
];

interface FeatureGroup {
  title: string;
  tab: FeatureTab;
  fields: Field[];
}

const featureField = (k: string, label: string): Field => ({ t: 'check', k, label });

/**
 * 功能面板只放“开关”和快捷分预设，具体参数统一去「显示设置」。
 * 这样「功能开关」是纯开关板，不再混入时钟、倒计时等长表单。
 */
export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    title: '人员与编辑',
    tab: 'score',
    fields: [
      featureField('featureAvatarEdit', '头像修改'),
      featureField('featureBatchAdd', '批量添加人员'),
      featureField('featureSearch', '人员 / 团队搜索'),
      featureField('featureSettingsResize', '设置窗口缩放'),
    ],
  },
  {
    title: '记分与操作',
    tab: 'score',
    fields: [
      featureField('featureQuickScore', '快捷记分按钮（人员 / 团队）'),
      featureField('featureTeamScore', '团队整体记分'),
      featureField('featureSpotlightTrigger', '手动 / API 突显（不加分）'),
      featureField('featureUndo', '撤销上一步记分'),
      featureField('featureResetScores', '重置本局分数'),
    ],
  },
  {
    title: '记分效率',
    tab: 'score',
    fields: [{ t: 'custom', id: 'quickPresets' }],
  },
  {
    title: '显示开关',
    tab: 'display',
    fields: [
      featureField('featureClock', '时钟'),
      featureField('featureCountdown', '倒计时'),
      featureField('featureLeaderboard', '排行榜视图'),
      featureField('featureRankTies', '并列名次'),
      featureField('featureMarquee', '跑马灯横幅'),
      featureField('featureWelcome', '欢迎幕布'),
      featureField('featureCarousel', '轮播多屏'),
      featureField('featureTeamPk', '团队 PK 视图'),
    ],
  },
  {
    title: '数据开关',
    tab: 'data',
    fields: [
      featureField('featureExportImport', '导出 / 导入项目'),
      featureField('featureCsvExport', '分数 CSV 导出'),
      featureField('featureDataMaintenance', '备份 / 清理工具'),
    ],
  },
];
