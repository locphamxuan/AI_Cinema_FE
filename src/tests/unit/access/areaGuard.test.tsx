import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AreaGuard } from '@/components/auth/AreaGuard';
import { useAppStore } from '@/store/useAppStore';
import { canEnter, homeAreaOf } from '@/lib/permissions';
import { toUserProfile } from '@/services/authService';
import { signInAs } from '@/tests/support/signIn';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

describe('Areas of the web portal', () => {
  it.each([
    ['manager', ['manager'], 'manager'],
    ['staff', ['staff'], 'staff'],
    ['admin', ['staff', 'admin'], 'admin'],
    ['user', [], null],
  ] as const)('lets a %s into %j and lands them on %s', (role, allowed, home) => {
    for (const area of ['manager', 'staff', 'admin'] as const) {
      expect(canEnter(area, role)).toBe((allowed as readonly string[]).includes(area));
    }
    expect(homeAreaOf(role)).toBe(home);
  });

  it('gives a member no area on the web: every other role has its own', () => {
    for (const role of ['user', 'vip'] as const) {
      expect(homeAreaOf(role)).toBeNull();
    }
    for (const role of ['manager', 'staff', 'admin'] as const) {
      expect(homeAreaOf(role)).not.toBeNull();
    }
  });

  it('keeps STAFF apart from ADMIN and carries the permissions the backend sent', () => {
    const profile = toUserProfile({ id: 'u', email: 's@x.vn', fullName: 'S', role: 'STAFF', isActive: true, permissions: ['member:ops.read'] });
    expect(profile.role).toBe('staff');
    expect(profile.permissions).toEqual(['member:ops.read']);
  });
});

describe('AreaGuard', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({ isAuthenticated: false, user: null });
  });

  it('renders the area for an allowed role', () => {
    signInAs('manager');
    render(<AreaGuard area="manager">Nội dung quản lý</AreaGuard>);
    expect(screen.getByText('Nội dung quản lý')).toBeInTheDocument();
  });

  it.each([
    ['admin', 'manager', '/admin'],
    ['staff', 'admin', '/staff'],
    ['manager', 'staff', '/manager'],
  ] as const)('sends a signed-in %s who opened the %s area straight to their own dashboard', (role, area, path) => {
    router.replace.mockClear();
    signInAs(role);
    render(<AreaGuard area={area}>Bí mật</AreaGuard>);
    expect(screen.queryByText('Bí mật')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Bạn không có quyền vào trang này' })).not.toBeInTheDocument();
    expect(router.replace).toHaveBeenCalledWith(path);
  });

  it('sends a visitor straight to the sign-in screen, which brings them back to the page they opened', () => {
    window.history.pushState({}, '', '/staff/lookup?tab=members');
    render(<AreaGuard area="staff">Vận hành</AreaGuard>);
    expect(screen.queryByText('Vận hành')).not.toBeInTheDocument();
    expect(router.replace).toHaveBeenCalledWith('/login?next=%2Fstaff%2Flookup%3Ftab%3Dmembers');
    window.history.pushState({}, '', '/');
  });

  it('signs out an account with no web area and opens the sign-in screen for another one', () => {
    signInAs('user');
    render(<AreaGuard area="admin">Bí mật</AreaGuard>);
    expect(screen.getByRole('heading', { name: 'Bạn không có quyền vào trang này' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Đăng nhập bằng tài khoản khác/ }));
    expect(router.push).toHaveBeenCalledWith('/login');
    expect(useAppStore.getState().user).toBeNull();
  });
});
