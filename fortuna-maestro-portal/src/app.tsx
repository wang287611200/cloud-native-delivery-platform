import { DeploymentUnitOutlined } from '@ant-design/icons';
import type { RunTimeLayoutConfig } from '@umijs/max';
import { useAntdConfigSetter, useModel } from '@umijs/max';
import type { ConfigProviderProps } from 'antd';
import React, { useEffect, useRef } from 'react';
import defaultSettings from '../config/defaultSettings';
import { ContextStatusBanner } from '@/components/Layout/ContextStatusBanner';
import { MobileBottomNav } from '@/components/Layout/MobileBottomNav';
import {
  MobileContextStrip,
  WorkspaceHeaderLeft,
  WorkspaceHeaderRight,
} from '@/components/Layout/WorkspaceHeaderControls';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { computeAccess } from '@/services/domainRules';
import { PERSONA_PRESETS } from '@/services/mockSeedData';
import {
  getAntdThemeConfig,
  getProLayoutThemeProps,
  persistThemeMode,
  readPersistedThemeMode,
  type ThemeMode,
} from '@/services/themeConfig';
import type { CurrentUserContext } from '@/types/domain';

export async function getInitialState(): Promise<{ currentUser: CurrentUserContext }> {
  const savedMode = readPersistedThemeMode();
  return {
    currentUser: {
      ...PERSONA_PRESETS.team_admin,
      themeMode: savedMode,
    },
  };
}

export const antd = (memo: ConfigProviderProps): ConfigProviderProps => {
  const initialMode = readPersistedThemeMode();
  return {
    ...memo,
    theme: getAntdThemeConfig(initialMode),
  };
};

const ThemeSyncShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state } = useModel('portalModel');
  const { isMobile } = useResponsiveViewport();
  const access = computeAccess(state.currentUser);
  const setAntdConfig = useAntdConfigSetter();
  const setAntdConfigRef = useRef(setAntdConfig);
  setAntdConfigRef.current = setAntdConfig;

  const lastAppliedModeRef = useRef<ThemeMode | null>(null);
  const mode = state.currentUser.themeMode;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.style.colorScheme = mode;
    persistThemeMode(mode);

    if (lastAppliedModeRef.current !== mode) {
      lastAppliedModeRef.current = mode;
      setAntdConfigRef.current({
        theme: getAntdThemeConfig(mode),
      });
    }
  }, [mode]);

  const showMobileNav = isMobile && !access.isExternalGuest;

  return (
    <div className={showMobileNav ? 'cndp-has-mobile-nav' : undefined} style={{ minHeight: '100%' }}>
      <MobileContextStrip />
      <ContextStatusBanner
        currentUser={state.currentUser}
        regionPlanes={state.regionPlanes}
      />
      {children}
      <MobileBottomNav />
    </div>
  );
};

export const layout: RunTimeLayoutConfig = ({ initialState }) => {
  const mode = initialState?.currentUser?.themeMode ?? readPersistedThemeMode();
  const themeProps = getProLayoutThemeProps(mode);

  return {
    ...defaultSettings,
    ...themeProps,
    logo: (
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: 6,
          background: 'var(--cndp-primary)',
          color: '#FFFFFF',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <DeploymentUnitOutlined style={{ fontSize: 16 }} />
      </div>
    ),
    headerContentRender: () => <WorkspaceHeaderLeft />,
    rightContentRender: () => <WorkspaceHeaderRight />,
    childrenRender: (children) => <ThemeSyncShell>{children}</ThemeSyncShell>,
  };
};
