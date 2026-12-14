import type { ProLayoutProps } from '@ant-design/pro-components';

const defaultSettings: ProLayoutProps & {
  pwa?: boolean;
  logo?: string;
} = {
  navTheme: 'light',
  colorPrimary: '#1D4ED8',
  layout: 'mix',
  splitMenus: false,
  contentWidth: 'Fluid',
  fixedHeader: true,
  fixSiderbar: true,
  siderWidth: 216,
  menu: {
    type: 'group',
  },
  colorWeak: false,
  title: '云原生交付平台',
  pwa: false,
  iconfontUrl: '',
  token: {
    header: {
      colorBgHeader: '#FFFFFF',
      colorHeaderTitle: '#0F172A',
      colorTextMenu: '#334155',
      colorTextMenuSecondary: '#475569',
      colorTextMenuSelected: '#1D4ED8',
      colorBgMenuItemSelected: '#EFF6FF',
      heightLayoutHeader: 52,
    },
    sider: {
      colorMenuBackground: '#FFFFFF',
      colorTextMenu: '#334155',
      colorTextMenuSelected: '#1D4ED8',
      colorBgMenuItemSelected: '#EFF6FF',
      colorTextMenuActive: '#1D4ED8',
      colorTextMenuItemHover: '#0F172A',
      colorBgMenuItemHover: '#F8FAFC',
      colorMenuItemDivider: '#E2E8F0',
    },
    pageContainer: {
      colorBgPageContainer: '#EEF3FB',
      paddingInlinePageContainerContent: 24,
      paddingBlockPageContainerContent: 20,
    },
  },
};

export default defaultSettings;
