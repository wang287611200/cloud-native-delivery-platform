import fs from 'node:fs';
import path from 'node:path';
import { theme as antdTheme } from 'antd';
import { describe, expect, it } from 'vitest';
import {
  getAntdThemeConfig,
  getContrastRatio,
  getGlassContrastRatio,
  getProLayoutThemeProps,
  getRelativeLuminance,
  THEME_PALETTES,
} from '@/services/themeConfig';

const ROOT_DIR = path.resolve(__dirname, '..');

function collectTsxFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsxFiles(fullPath));
    } else if (entry.isFile() && (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts'))) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Dark Mode & Dual-Theme Architecture Checks', () => {
  it('switches Ant Design root ConfigProvider algorithm and surfaces cleanly between light and dark', () => {
    const lightCfg = getAntdThemeConfig('light');
    const darkCfg = getAntdThemeConfig('dark');

    expect(lightCfg.algorithm).toBe(antdTheme.defaultAlgorithm);
    expect(darkCfg.algorithm).toBe(antdTheme.darkAlgorithm);

    expect(getRelativeLuminance(THEME_PALETTES.light.bgLayout)).toBeGreaterThan(0.85);
    expect(getRelativeLuminance(THEME_PALETTES.dark.bgLayout)).toBeLessThan(0.03);
    expect(getRelativeLuminance(THEME_PALETTES.dark.bgContainer)).toBeLessThan(0.05);
    expect(getRelativeLuminance(THEME_PALETTES.dark.bgElevated)).toBeLessThan(0.08);
  });

  it('switches ProLayout header, sider, and pageContainer tokens to realDark in dark mode', () => {
    const darkLayout = getProLayoutThemeProps('dark');
    expect(darkLayout.navTheme).toBe('realDark');
    expect(darkLayout.token?.header?.colorBgHeader).toBe(THEME_PALETTES.dark.bgContainer);
    expect(darkLayout.token?.sider?.colorMenuBackground).toBe(THEME_PALETTES.dark.bgContainer);
    expect(darkLayout.token?.pageContainer?.colorBgPageContainer).toBe(THEME_PALETTES.dark.bgLayout);

    // Ensure dark mode layout never falls back to light surfaces
    expect(
      getRelativeLuminance(String(darkLayout.token?.header?.colorBgHeader)),
    ).toBeLessThan(0.05);
    expect(
      getRelativeLuminance(String(darkLayout.token?.sider?.colorMenuBackground)),
    ).toBeLessThan(0.05);
    expect(
      getRelativeLuminance(String(darkLayout.token?.pageContainer?.colorBgPageContainer)),
    ).toBeLessThan(0.03);
  });

  it('meets WCAG AA (>= 4.5:1) contrast for primary and secondary text in both light and dark modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const p = THEME_PALETTES[mode];
      expect(getContrastRatio(p.textPrimary, p.bgContainer)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.textPrimary, p.bgLayout)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.textSecondary, p.bgContainer)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.menuText, p.bgContainer)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.menuSelectedText, p.menuSelectedBg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('defines a matching [data-theme="dark"] override for every semantic CSS color variable in src/global.less', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'src/global.less'), 'utf8');
    const rootBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    const darkBlock = css.match(/\[data-theme='dark'\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    const extractVars = (block: string) =>
      Array.from(block.matchAll(/(--cndp-[a-z0-9-]+)\s*:/g))
        .map((m) => m[1])
        .filter((name) => name !== '--cndp-mono-font');

    const rootVars = extractVars(rootBlock);
    const darkVars = new Set(extractVars(darkBlock));

    expect(rootVars.length).toBeGreaterThanOrEqual(15);
    for (const variable of rootVars) {
      expect(darkVars.has(variable), `Missing dark override in src/global.less for ${variable}`).toBe(
        true,
      );
    }
  });

  it('prevents hardcoded light background hex colors in pages and components', () => {
    const files = [
      ...collectTsxFiles(path.join(ROOT_DIR, 'src/pages')),
      ...collectTsxFiles(path.join(ROOT_DIR, 'src/components')),
    ];
    const forbiddenLightBg =
      /background(?:Color)?\s*:\s*['"`](#fff(?:fff)?|#f[0-9a-f]{5}|#e[0-9a-f]{5}|white)['"`]/i;

    const offenders: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (forbiddenLightBg.test(content)) {
        offenders.push(path.relative(ROOT_DIR, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('keeps root ConfigProvider synced via useAntdConfigSetter without render loops and persists theme', () => {
    const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src/app.tsx'), 'utf8');
    expect(appSource).toContain('useAntdConfigSetter');
    expect(appSource).toContain('getAntdThemeConfig');
    expect(appSource).toContain('getProLayoutThemeProps');
    expect(appSource).toContain('persistThemeMode');
    expect(appSource).toContain('lastAppliedModeRef');
    expect(appSource).toContain("document.documentElement.setAttribute('data-theme', mode)");
  });

  it('meets WCAG AA (>= 4.5:1) alpha-composited contrast on frosted glass surfaces over canvas in both light and dark modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const p = THEME_PALETTES[mode];
      expect(getGlassContrastRatio(p.textPrimary, p.glass.surfaceRgba, p.bgLayout)).toBeGreaterThanOrEqual(4.5);
      expect(getGlassContrastRatio(p.textSecondary, p.glass.surfaceRgba, p.bgLayout)).toBeGreaterThanOrEqual(4.5);
      expect(getGlassContrastRatio(p.textPrimary, p.glass.elevatedRgba, p.bgLayout)).toBeGreaterThanOrEqual(4.5);
      expect(getGlassContrastRatio(p.textSecondary, p.glass.elevatedRgba, p.bgLayout)).toBeGreaterThanOrEqual(4.5);
      expect(p.glass.blurMobilePx).toBeLessThanOrEqual(12);
    }
  });

  it('defines glassmorphism mobile blur clamp and reduced-transparency / @supports solid fallbacks in src/global.less', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'src/global.less'), 'utf8');
    expect(css).toContain('--cndp-glass-surface');
    expect(css).toContain('--cndp-glass-blur-mobile');
    expect(css).toContain('prefers-reduced-transparency: reduce');
    expect(css).toContain('@supports not');
    expect(css).toContain('backdrop-filter: none');
    expect(css).toContain('--cndp-scrollbar-thumb');
    expect(css).toContain('--cndp-scrollbar-thumb-hover');
    expect(css).toContain('::-webkit-scrollbar');
    expect(css).toContain('scrollbar-width: thin');
    expect(css).toContain('scrollbar-gutter: stable');
  });

  it('applies single-layer glass to .ant-pro-layout-header and keeps .ant-pro-global-header & spacer transparent', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'src/global.less'), 'utf8');
    expect(css).toMatch(
      /\.ant-pro-layout\s+\.ant-pro-layout-header\s*\{[^}]*background:\s*var\(--cndp-glass-elevated\)\s*!important;/,
    );
    expect(css).toMatch(
      /\.ant-pro-layout\s+\.ant-layout-header:not\(\.ant-pro-layout-header\),\s*\.ant-pro-layout\s+\.ant-pro-global-header\s*\{[^}]*background:\s*transparent\s*!important;[^}]*backdrop-filter:\s*none\s*!important;/,
    );
    expect(css).not.toMatch(/\.ant-pro-global-header\s*,\s*\.ant-pro-layout\s+\.ant-layout-header/);
  });
});
