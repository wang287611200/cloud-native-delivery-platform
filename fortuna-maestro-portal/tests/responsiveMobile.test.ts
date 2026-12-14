import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeResponsiveFlags,
  resolveResponsiveDrawerWidth,
} from '@/hooks/useResponsiveViewport';

const ROOT_DIR = path.resolve(__dirname, '..');

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      acc.push(fullPath);
    }
  }
  return acc;
}

describe('Mobile & Tablet Responsive Architecture Checks', () => {
  it('computes mobile/tablet/desktop flags and clamps drawer widths on mobile', () => {
    const mobile = computeResponsiveFlags({ xs: true, sm: false, md: false, lg: false });
    expect(mobile).toEqual({ isMobile: true, isTablet: false, isDesktop: false });
    expect(resolveResponsiveDrawerWidth(760, mobile.isMobile)).toBe('100%');

    const tablet = computeResponsiveFlags({ xs: true, sm: true, md: true, lg: false });
    expect(tablet).toEqual({ isMobile: false, isTablet: true, isDesktop: false });
    expect(resolveResponsiveDrawerWidth(760, tablet.isMobile)).toBe(760);

    const desktop = computeResponsiveFlags({ xs: true, sm: true, md: true, lg: true });
    expect(desktop).toEqual({ isMobile: false, isTablet: false, isDesktop: true });
    expect(resolveResponsiveDrawerWidth(920, desktop.isMobile)).toBe(920);
  });

  it('declares viewport-fit=cover meta for iOS/mobile safe areas in config/config.ts', () => {
    const configSource = fs.readFileSync(path.join(ROOT_DIR, 'config/config.ts'), 'utf8');
    expect(configSource).toContain('viewport-fit=cover');
  });

  it('forbids hardcoded numeric Drawer widths without mobile responsive clamping', () => {
    const files = [
      ...walkFiles(path.join(ROOT_DIR, 'src/pages')),
      ...walkFiles(path.join(ROOT_DIR, 'src/components')),
    ];
    const offenders: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const drawerBlocks = content.match(/<Drawer\b[\s\S]*?>/g) ?? [];
      for (const block of drawerBlocks) {
        if (/\bwidth=\{\d+\}/.test(block)) {
          offenders.push(`${path.relative(ROOT_DIR, file)}: ${block.split('\n')[0]}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('requires every Ant Design Table across pages and components to configure horizontal scroll', () => {
    const files = [
      ...walkFiles(path.join(ROOT_DIR, 'src/pages')),
      ...walkFiles(path.join(ROOT_DIR, 'src/components')),
    ];
    const offenders: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const tableStarts = [...content.matchAll(/<Table\b/g)];
      for (const match of tableStarts) {
        const startIdx = match.index ?? 0;
        const snippet = content.slice(startIdx, startIdx + 360);
        if (!snippet.includes('scroll={{ x:')) {
          offenders.push(path.relative(ROOT_DIR, file));
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('defines mobile CSS breakpoints, vertical 3-tier topology, safe-area nav, and dark support', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'src/global.less'), 'utf8');
    expect(css).toContain('@media (max-width: 767px)');
    expect(css).toContain('.cndp-tier-flow');
    expect(css).toContain('flex-direction: column');
    expect(css).toContain('.cndp-mobile-bottom-nav');
    expect(css).toContain('env(safe-area-inset-bottom');
    expect(css).toContain('.cndp-mobile-context-bar');
    expect(css).toContain('.ant-drawer-content-wrapper');
    expect(css).toContain('max-width: 100vw');
  });

  it('wires MobileContextStrip, MobileBottomNav, and mobile card views on the 4 high-frequency pages', () => {
    const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src/app.tsx'), 'utf8');
    expect(appSource).toContain('MobileContextStrip');
    expect(appSource).toContain('MobileBottomNav');

    const highFreqPages = [
      'src/pages/Overview/index.tsx',
      'src/pages/Approvals/index.tsx',
      'src/pages/AppDelivery/index.tsx',
      'src/pages/Drift/index.tsx',
    ];
    for (const rel of highFreqPages) {
      const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      expect(src).toContain('cndp-mobile-card-list');
      expect(src).toContain('useResponsiveViewport');
    }
  });

  it('wires Option A single-row environment rail and uncluttered tabs on AppDelivery Detail', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'src/global.less'), 'utf8');
    const detailSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/pages/AppDelivery/Detail.tsx'),
      'utf8',
    );

    expect(css).toContain('.cndp-env-rail');
    expect(css).toContain('.cndp-env-rail-item');
    expect(css).toContain('.cndp-env-rail-add');
    expect(css).toContain('.cndp-topology-footer');
    expect(detailSource).toContain('cndp-env-rail');
    expect(detailSource).toContain('cndp-env-rail-item');
    expect(detailSource).not.toContain('tabBarExtraContent');
  });
});
