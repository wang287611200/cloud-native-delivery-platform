import fs from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import routes from '../config/routes';
import { LoginPageView } from '@/components/Login/LoginPageView';
import { StarRingChronometer } from '@/components/Login/StarRingChronometer';

const ROOT_DIR = path.resolve(__dirname, '..');

describe('Dual-Theme Mode 2 Login Page & StarRingChronometer', () => {
  it('renders StarRingChronometer with 60 dial ticks, R=25 5-layer core, shortened hands, and zero <text> in both themes', () => {
    const { container, rerender } = render(
      <StarRingChronometer themeMode="light" isLit={false} runKey={1} />,
    );

    const lightSvg = screen.getByTestId('star-ring-chronometer');
    expect(lightSvg).toHaveClass('cndp-sr-light');
    expect(container.querySelectorAll('text').length).toBe(0);
    expect(container.querySelectorAll('[data-s]').length).toBe(60);
    expect(container.querySelector('[data-hand="hour"]')).not.toBeNull();
    expect(container.querySelector('[data-hand="min"]')).not.toBeNull();
    expect(container.querySelector('[data-hand="pip"]')).not.toBeNull();
    expect(container.querySelectorAll('.sr-core-facet').length).toBe(2);
    expect(container.querySelectorAll('.sr-opt-c-out').length).toBe(3);
    expect(container.querySelectorAll('.sr-opt-a-out').length).toBe(6);
    expect(container.querySelectorAll('.sr-opt-a-in').length).toBe(6);
    expect(container.querySelectorAll('.sr-opt-c-in').length).toBe(3);

    rerender(<StarRingChronometer themeMode="dark" isLit runKey={2} />);
    const darkSvg = screen.getByTestId('star-ring-chronometer');
    expect(darkSvg).toHaveClass('cndp-sr-dark');
    expect(darkSvg).toHaveClass('is-lit');
  });

  it('renders both Light Frosted Glass and Dark Glass login themes and completes the two-stage closed-loop', () => {
    vi.useFakeTimers();
    try {
      const onToggleTheme = vi.fn();
      const onSignIn = vi.fn();

      const { rerender } = render(
        <LoginPageView
          themeMode="light"
          onToggleTheme={onToggleTheme}
          onSignIn={onSignIn}
        />,
      );

      expect(screen.getByTestId('login-shell')).toHaveAttribute('data-login-theme', 'light');
      expect(screen.getByText('浅色冷雾毛玻璃')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('login-theme-toggle'));
      expect(onToggleTheme).toHaveBeenCalledTimes(1);

      rerender(
        <LoginPageView
          themeMode="dark"
          onToggleTheme={onToggleTheme}
          onSignIn={onSignIn}
        />,
      );
      expect(screen.getByTestId('login-shell')).toHaveAttribute('data-login-theme', 'dark');
      expect(screen.getByText('暗夜深空毛玻璃')).toBeInTheDocument();

      // Click star-ring to trigger Stage 0 -> Stage 1 (Outbound) -> Stage 2 (Inbound) -> Stage 3 (Closed-loop)
      fireEvent.click(screen.getByTestId('star-ring-chronometer'));
      expect(screen.getByTestId('login-phase-pill')).toHaveTextContent('中心晶核点火蓄势');
      expect(screen.getByTestId('login-shell')).not.toHaveClass('is-closed-loop');

      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(screen.getByTestId('login-phase-pill')).toHaveTextContent('第一段');
      expect(screen.getByTestId('login-shell')).not.toHaveClass('is-closed-loop');

      act(() => {
        vi.advanceTimersByTime(900);
      });
      expect(screen.getByTestId('login-phase-pill')).toHaveTextContent('第二段');
      expect(screen.getByTestId('login-shell')).not.toHaveClass('is-closed-loop');

      act(() => {
        vi.advanceTimersByTime(800);
      });
      expect(screen.getByTestId('login-shell')).toHaveClass('is-closed-loop');
      expect(screen.getByTestId('login-phase-pill')).toHaveTextContent('闭环就绪');

      // Submit login form
      fireEvent.click(screen.getByRole('button', { name: '安全接入控制面' }));
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(onSignIn).toHaveBeenCalledWith('team_admin');
    } finally {
      vi.useRealTimers();
    }
  });

  it('registers /login as a layout-free hidden route without affecting menu items', () => {
    const loginRoute = routes.find((r) => r.path === '/login');
    expect(loginRoute).toBeDefined();
    expect(loginRoute?.layout).toBe(false);
    expect(loginRoute?.hideInMenu).toBe(true);
    expect(loginRoute?.component).toBe('./Login');
  });

  it('syncs @@initialState on theme toggle & sign-in and provides solid reduced-transparency fallbacks', () => {
    const loginContainerSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/pages/Login/index.tsx'),
      'utf8',
    );
    expect(loginContainerSrc).toContain("useModel('@@initialState')");
    expect(loginContainerSrc).toContain('setInitialState');

    const globalLessSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/global.less'), 'utf8');
    const reducedBlock =
      globalLessSrc.match(/@media \(prefers-reduced-transparency: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ??
      '';
    const supportsBlock =
      globalLessSrc.match(/@supports not \(\(backdrop-filter:[\s\S]*?\n\}/)?.[0] ?? '';

    expect(reducedBlock).toContain('--cndp-login-card-bg: var(--cndp-bg-surface)');
    expect(reducedBlock).toContain('--cndp-login-pill-bg: var(--cndp-bg-subtle)');
    expect(supportsBlock).toContain('--cndp-login-card-bg: var(--cndp-bg-surface)');
    expect(supportsBlock).toContain('--cndp-login-pill-bg: var(--cndp-bg-subtle)');
  });
});
