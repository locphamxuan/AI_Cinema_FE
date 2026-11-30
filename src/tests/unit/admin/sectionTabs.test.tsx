import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SectionTabs } from '@/features/admin/components/SectionTabs';
import { PERMISSION } from '@/lib/permissions';
import { signInAs } from '@/tests/support/signIn';

const search = { tab: 'roles' };
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/settings',
  useSearchParams: () => new URLSearchParams(search),
}));

const tabs = [
  { key: 'projects', label: 'Giám sát dự án', permission: PERMISSION.PROJECT_OVERSEE, content: <p>Danh sách dự án</p> },
  { key: 'roles', label: 'Phân quyền', permission: PERMISSION.ROLE_MANAGE, content: <p>Bảng phân quyền</p> },
  { key: 'plans', label: 'Gói tháng', permission: PERMISSION.BILLING_PLAN_MANAGE, content: <p>Gói tháng</p> },
];

describe('SectionTabs', () => {
  it('opens the tab named in ?tab= and links every tab the account may open', () => {
    signInAs('admin');
    render(<SectionTabs title="Cài đặt" description="Mô tả" tabs={tabs} />);

    expect(screen.getByText('Bảng phân quyền')).toBeInTheDocument();
    expect(screen.queryByText('Danh sách dự án')).toBeNull();
    expect(screen.getByRole('link', { name: 'Phân quyền' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Gói tháng' })).toHaveAttribute('href', '/admin/settings?tab=plans');
  });

  it('hides the tabs a permission does not open and falls back to the first open one', () => {
    signInAs('admin', [PERMISSION.BILLING_PLAN_MANAGE]);
    render(<SectionTabs title="Cài đặt" description="Mô tả" tabs={tabs} />);

    expect(screen.getByText('Gói tháng')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Phân quyền' })).toBeNull();
  });
});
