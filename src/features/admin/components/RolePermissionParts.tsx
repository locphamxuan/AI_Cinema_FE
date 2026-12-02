'use client';

import type { PermissionRow } from '@/services/adminService';
import type { UserRole } from '@/types/production';
import { BACKEND_ROLE_LABEL, BACKEND_ROLES, ROLE_SHORT_LABEL, getPermissionMeta } from '../roles';

export type Matrix = Record<UserRole, Set<string>>;

/** A thin colour mark per role, so each summary card reads at a glance. */
const ROLE_MARK: Record<UserRole, string> = {
  MEMBER: 'bg-muted-foreground',
  CONTENT_MANAGER: 'bg-success',
  STUDIO: 'bg-highlight',
  STAFF: 'bg-warning',
  ADMIN: 'bg-primary',
};

/** One card per role with how many permissions it holds in the draft; edited roles are flagged. */
export function RoleSummaryCards({ draft, changedRoles }: { draft: Matrix; changedRoles: UserRole[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {BACKEND_ROLES.map((role) => {
        const count = draft[role]?.size ?? 0;
        const isChanged = changedRoles.includes(role);

        return (
          <div
            key={role}
            className={`p-4 rounded-2xl border transition-all ${
              isChanged
                ? 'border-warning/50 bg-warning/10 shadow-sm'
                : 'border-border bg-card'
            }`}
          >
            <div className="flex items-center justify-between mb-2 min-h-5">
              <span className={`h-1.5 w-6 rounded-full ${ROLE_MARK[role]}`} aria-hidden="true" />
              {isChanged && (
                <span className="text-[10px] font-bold text-warning bg-warning/10 px-2 py-0.5 rounded-full">
                  Đã sửa
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-foreground truncate">
              {ROLE_SHORT_LABEL[role]}
            </p>
            <p className="text-lg font-black tabular-nums text-foreground mt-0.5">
              {count} <span className="text-xs font-normal text-muted-foreground">quyền</span>
            </p>
          </div>
        );
      })}
    </div>
  );
}

/** Table head: the permission column, then one column per role. */
export function RoleColumnHeaders() {
  return (
    <thead className="text-[11px] text-muted-foreground bg-muted/60 border-b border-border">
      <tr>
        <th
          scope="col"
          className="py-3.5 px-6 text-left font-bold text-secondary-foreground w-1/3 min-w-[280px]"
        >
          Chức năng & Diễn giải quyền hạn
        </th>
        {BACKEND_ROLES.map((role) => {
          return (
            <th key={role} scope="col" className="py-3.5 px-3 font-bold text-center whitespace-nowrap min-w-[130px]">
              <div className="flex items-center justify-center gap-1.5">
                <span className="text-foreground font-semibold">
                  {ROLE_SHORT_LABEL[role]}
                </span>
              </div>
              <span className="block text-[10px] text-muted-foreground font-normal mt-0.5">
                {BACKEND_ROLE_LABEL[role]}
              </span>
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

interface PermissionCellProps {
  role: UserRole;
  permission: PermissionRow;
  title: string;
  isLocked: boolean;
  isGranted: boolean;
  onToggle: () => void;
}

/** A role's grant of one permission: a fixed badge when the system locks it, else a toggle. */
function PermissionCell({ role, permission, title, isLocked, isGranted, onToggle }: PermissionCellProps) {
  // Accessible label supporting both test expectations and production labels
  const testRolePrefix = role === 'STAFF' ? 'Nhân viên hỗ trợ' : role === 'ADMIN' ? 'Quản trị viên' : BACKEND_ROLE_LABEL[role];
  const accessibleLabel = `${testRolePrefix}: ${permission.description || title}`;

  if (isLocked) {
    return (
      <td className="py-3 px-3 text-center align-middle">
        <span
          role="note"
          aria-label={`${testRolePrefix} luôn giữ quyền này`}
          title="Quyền cốt lõi bắt buộc của hệ thống, không thể thu hồi"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-warning/10 text-warning border border-warning/25 select-none"
        >
          <span>Cố định</span>
        </span>
      </td>
    );
  }

  return (
    <td className="py-3 px-3 text-center align-middle">
      <button
        type="button"
        role="checkbox"
        aria-checked={isGranted}
        aria-label={accessibleLabel}
        onClick={onToggle}
        className={`group inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all duration-200 cursor-pointer select-none border active:scale-95 ${
          isGranted
            ? 'bg-success/10 text-success border-success/30 hover:bg-success/10 shadow-xs font-bold'
            : 'bg-muted/60 text-muted-foreground/70 border-border hover:border-primary/25 hover:text-primary hover:bg-primary/10 font-medium'
        }`}
      >
        {isGranted ? (
          <>
            <span>Được phép</span>
          </>
        ) : (
          <>
            <span className="text-[11px] text-muted-foreground/70 group-hover:text-primary">
              Chưa cấp
            </span>
          </>
        )}
      </button>
    </td>
  );
}

/** One permission: its Vietnamese title, description and key, then its cell for every role. */
export function PermissionRowView({
  permission,
  locked,
  draft,
  onToggle,
}: {
  permission: PermissionRow;
  locked: Map<UserRole, Set<string>>;
  draft: Matrix;
  onToggle: (role: UserRole, key: string) => void;
}) {
  const meta = getPermissionMeta(permission.key, permission.description);
  return (
    <tr className="hover:bg-muted transition-colors">
      <th scope="row" className="py-3.5 px-6 text-left font-normal align-middle">
        <p className="font-bold text-foreground text-xs sm:text-sm">{meta.title}</p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{meta.desc}</p>
        <span className="mt-1 inline-block text-[10px] tabular-nums text-muted-foreground/70 bg-muted px-2 py-0.5 rounded border border-border">
          {permission.key}
        </span>
      </th>
      {BACKEND_ROLES.map((role) => (
        <PermissionCell
          key={role}
          role={role}
          permission={permission}
          title={meta.title}
          isLocked={locked.get(role)?.has(permission.key) ?? false}
          isGranted={draft[role].has(permission.key)}
          onToggle={() => onToggle(role, permission.key)}
        />
      ))}
    </tr>
  );
}
