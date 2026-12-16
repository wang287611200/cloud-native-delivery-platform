import { history, useAntdConfigSetter, useModel } from '@umijs/max';
import { message } from 'antd';
import React, { useCallback, useEffect, useRef } from 'react';
import { LoginPageView } from '@/components/Login/LoginPageView';
import { PERSONA_PRESETS } from '@/services/mockSeedData';
import {
  getAntdThemeConfig,
  persistThemeMode,
  type ThemeMode,
} from '@/services/themeConfig';
import type { PersonaId } from '@/types/domain';

const LoginPage: React.FC = () => {
  const { state, switchPersona, toggleThemeMode } = useModel('portalModel');
  const { setInitialState } = useModel('@@initialState');
  const setAntdConfig = useAntdConfigSetter();
  const setAntdConfigRef = useRef(setAntdConfig);
  setAntdConfigRef.current = setAntdConfig;

  const lastAppliedModeRef = useRef<ThemeMode | null>(null);
  const queryAppliedRef = useRef<boolean>(false);
  const mode = state.currentUser.themeMode;

  const syncInitialStateTheme = useCallback(
    (nextMode: ThemeMode) => {
      setInitialState((prev) => ({
        currentUser: {
          ...(prev?.currentUser ?? state.currentUser),
          themeMode: nextMode,
        },
      }));
    },
    [setInitialState, state.currentUser],
  );

  // Support direct preview via /login?theme=light or /login?theme=dark
  useEffect(() => {
    if (queryAppliedRef.current || typeof window === 'undefined') return;
    queryAppliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('theme');
    if ((requested === 'light' || requested === 'dark') && requested !== mode) {
      toggleThemeMode();
      syncInitialStateTheme(requested);
    }
  }, [mode, syncInitialStateTheme, toggleThemeMode]);

  // Sync root document theme & Ant Design ConfigProvider (since /login has layout: false)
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

  const handleToggleTheme = useCallback(() => {
    const nextMode: ThemeMode = mode === 'light' ? 'dark' : 'light';
    toggleThemeMode();
    syncInitialStateTheme(nextMode);
  }, [mode, syncInitialStateTheme, toggleThemeMode]);

  const handleSignIn = useCallback(
    (selectedPersona: PersonaId) => {
      switchPersona(selectedPersona);
      setInitialState((prev) => ({
        currentUser: {
          ...PERSONA_PRESETS[selectedPersona],
          themeMode: mode,
          activeTeamId:
            selectedPersona === 'external_guest'
              ? 'team-trade'
              : prev?.currentUser?.activeTeamId ?? state.currentUser.activeTeamId,
        },
      }));
      message.success(`已安全接入控制面：${PERSONA_PRESETS[selectedPersona].name}`);
      if (selectedPersona === 'external_guest') {
        history.push('/delivery/apps/app-order');
      } else {
        history.push('/workspace/overview');
      }
    },
    [mode, setInitialState, state.currentUser.activeTeamId, switchPersona],
  );

  return (
    <LoginPageView
      themeMode={mode}
      initialPersonaId={state.currentUser.personaId}
      onToggleTheme={handleToggleTheme}
      onSignIn={handleSignIn}
    />
  );
};

export default LoginPage;
