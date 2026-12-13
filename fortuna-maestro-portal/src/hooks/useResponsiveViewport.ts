import { Grid } from 'antd';

const { useBreakpoint } = Grid;

export interface ResponsiveViewportState {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  getDrawerWidth: (desktopWidth: number) => number | string;
}

export function computeResponsiveFlags(screens: {
  xs?: boolean;
  sm?: boolean;
  md?: boolean;
  lg?: boolean;
}): Omit<ResponsiveViewportState, 'getDrawerWidth'> {
  const hasAnyScreen = Boolean(screens.xs || screens.sm || screens.md || screens.lg);
  // Before breakpoint observer hydrates (or in jsdom), default to desktop unless xs/sm without md
  const isMobile = hasAnyScreen ? !screens.md : false;
  const isTablet = Boolean(screens.md && !screens.lg);
  const isDesktop = hasAnyScreen ? Boolean(screens.lg) : true;
  return { isMobile, isTablet, isDesktop };
}

export function resolveResponsiveDrawerWidth(
  desktopWidth: number,
  isMobile: boolean,
): number | string {
  return isMobile ? '100%' : desktopWidth;
}

export function useResponsiveViewport(): ResponsiveViewportState {
  const screens = useBreakpoint();
  const { isMobile, isTablet, isDesktop } = computeResponsiveFlags(screens);

  return {
    isMobile,
    isTablet,
    isDesktop,
    getDrawerWidth: (desktopWidth: number) => resolveResponsiveDrawerWidth(desktopWidth, isMobile),
  };
}
