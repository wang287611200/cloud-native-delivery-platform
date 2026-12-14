import type { ProLayoutProps } from '@ant-design/pro-components';
import { theme as antdTheme, type ThemeConfig } from 'antd';

export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'cndp-theme-mode';

export function readPersistedThemeMode(): ThemeMode {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    }
  } catch {
    // Ignore storage restrictions in private contexts
  }
  return 'light';
}

export function persistThemeMode(mode: ThemeMode): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage restrictions in private contexts
  }
}

export interface GlassMaterialSpec {
  surfaceRgba: string;
  elevatedRgba: string;
  blurDesktopPx: number;
  blurMobilePx: number;
  specularBorder: string;
  hairlineBorder: string;
}

export interface ThemePaletteSpec {
  primary: string;
  bgLayout: string;
  bgContainer: string;
  bgElevated: string;
  bgSubtle: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  menuText: string;
  menuSelectedBg: string;
  menuSelectedText: string;
  menuHoverBg: string;
  menuHoverText: string;
  glass: GlassMaterialSpec;
}

export const THEME_PALETTES: Record<ThemeMode, ThemePaletteSpec> = {
  light: {
    primary: '#1D4ED8',
    bgLayout: '#EEF3FB',
    bgContainer: '#FFFFFF',
    bgElevated: '#FFFFFF',
    bgSubtle: '#F8FAFC',
    border: '#E2E8F0',
    borderStrong: '#CBD5E1',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    menuText: '#334155',
    menuSelectedBg: '#EFF6FF',
    menuSelectedText: '#1D4ED8',
    menuHoverBg: '#F8FAFC',
    menuHoverText: '#0F172A',
    glass: {
      surfaceRgba: 'rgba(255, 255, 255, 0.72)',
      elevatedRgba: 'rgba(255, 255, 255, 0.84)',
      blurDesktopPx: 20,
      blurMobilePx: 12,
      specularBorder: 'rgba(255, 255, 255, 0.85)',
      hairlineBorder: 'rgba(148, 163, 184, 0.28)',
    },
  },
  dark: {
    primary: '#3B82F6',
    bgLayout: '#060A14',
    bgContainer: '#121824',
    bgElevated: '#1A2232',
    bgSubtle: '#1A2232',
    border: '#263245',
    borderStrong: '#334155',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    menuText: '#CBD5E1',
    menuSelectedBg: '#1D2C4A',
    menuSelectedText: '#60A5FA',
    menuHoverBg: '#1A2232',
    menuHoverText: '#F8FAFC',
    glass: {
      surfaceRgba: 'rgba(15, 23, 42, 0.68)',
      elevatedRgba: 'rgba(30, 41, 59, 0.76)',
      blurDesktopPx: 18,
      blurMobilePx: 12,
      specularBorder: 'rgba(148, 163, 184, 0.24)',
      hairlineBorder: 'rgba(51, 65, 85, 0.55)',
    },
  },
};

export function getAntdThemeConfig(mode: ThemeMode): ThemeConfig {
  const palette = THEME_PALETTES[mode];
  const isDark = mode === 'dark';

  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: palette.primary,
      colorBgLayout: palette.bgLayout,
      colorBgContainer: palette.bgContainer,
      colorBgElevated: palette.bgElevated,
      colorBorder: palette.borderStrong,
      colorBorderSecondary: palette.border,
      colorText: palette.textPrimary,
      colorTextSecondary: palette.textSecondary,
      borderRadius: 6,
      fontFamily:
        "'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
    },
    components: {
      Layout: {
        headerBg: palette.bgContainer,
        siderBg: palette.bgContainer,
        bodyBg: palette.bgLayout,
      },
      Menu: {
        itemBg: palette.bgContainer,
        subMenuItemBg: palette.bgContainer,
        itemColor: palette.menuText,
        itemHoverBg: palette.menuHoverBg,
        itemHoverColor: palette.menuHoverText,
        itemSelectedBg: palette.menuSelectedBg,
        itemSelectedColor: palette.menuSelectedText,
      },
      Table: {
        headerBg: palette.bgSubtle,
        headerColor: palette.textPrimary,
        rowHoverBg: isDark ? '#1A2436' : '#F8FAFC',
        borderColor: palette.border,
      },
      Drawer: {
        colorBgElevated: palette.bgContainer,
      },
      Modal: {
        contentBg: palette.bgContainer,
        headerBg: palette.bgContainer,
      },
      Segmented: {
        trackBg: palette.bgSubtle,
        itemSelectedBg: isDark ? '#263245' : '#FFFFFF',
        itemSelectedColor: palette.textPrimary,
      },
    },
  };
}

export function getProLayoutThemeProps(mode: ThemeMode): Partial<ProLayoutProps> {
  const palette = THEME_PALETTES[mode];
  const isDark = mode === 'dark';

  return {
    navTheme: isDark ? 'realDark' : 'light',
    colorPrimary: palette.primary,
    token: {
      bgLayout: palette.bgLayout,
      colorBgAppListIconHover: palette.menuHoverBg,
      colorTextAppListIconHover: palette.menuHoverText,
      header: {
        colorBgHeader: palette.bgContainer,
        colorHeaderTitle: palette.textPrimary,
        colorTextMenu: palette.menuText,
        colorTextMenuSecondary: palette.textSecondary,
        colorTextMenuSelected: palette.menuSelectedText,
        colorBgMenuItemSelected: palette.menuSelectedBg,
        colorTextRightActionsItem: palette.textPrimary,
        heightLayoutHeader: 52,
      },
      sider: {
        colorMenuBackground: palette.bgContainer,
        colorTextMenu: palette.menuText,
        colorTextMenuSelected: palette.menuSelectedText,
        colorBgMenuItemSelected: palette.menuSelectedBg,
        colorTextMenuActive: palette.menuSelectedText,
        colorTextMenuItemHover: palette.menuHoverText,
        colorBgMenuItemHover: palette.menuHoverBg,
        colorMenuItemDivider: palette.border,
        colorTextMenuTitle: palette.textPrimary,
      },
      pageContainer: {
        colorBgPageContainer: palette.bgLayout,
        paddingInlinePageContainerContent: 24,
        paddingBlockPageContainerContent: 20,
      },
    },
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : cleaned;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function parseRgba(rgba: string): [number, number, number, number] {
  const match = rgba.match(
    /rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*\)/i,
  );
  if (!match) {
    throw new Error(`Invalid rgba string: ${rgba}`);
  }
  return [
    Number.parseFloat(match[1]),
    Number.parseFloat(match[2]),
    Number.parseFloat(match[3]),
    match[4] !== undefined ? Number.parseFloat(match[4]) : 1,
  ];
}

export function compositeRgbaOverHex(rgba: string, backdropHex: string): string {
  const [fgR, fgG, fgB, alpha] = parseRgba(rgba);
  const [bgR, bgG, bgB] = hexToRgb(backdropHex);
  const toHex = (value: number) =>
    Math.min(255, Math.max(0, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  const r = fgR * alpha + bgR * (1 - alpha);
  const g = fgG * alpha + bgG * (1 - alpha);
  const b = fgB * alpha + bgB * (1 - alpha);
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function getGlassContrastRatio(
  textHex: string,
  glassRgba: string,
  backdropHex: string,
): number {
  const effectiveSurfaceHex = compositeRgbaOverHex(glassRgba, backdropHex);
  return getContrastRatio(textHex, effectiveSurfaceHex);
}
