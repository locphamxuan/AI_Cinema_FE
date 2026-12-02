'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, Lock, Pencil, Search, Trash2, Unlock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adminService, type AccountPage, type AccountRow } from '@/services/adminService';
import { toast } from '@/components/ui/Toast';
import { fieldInputClass } from '@/components/ui/FormField';
import { useAppStore } from '@/store/useAppStore';
import { useCan } from '@/hooks/useCan';
import { PERMISSION } from '@/lib/permissions';
import type { UserRole } from '@/types/production';
import { ASSIGNABLE_ROLES, BACKEND_ROLE_LABEL, BACKEND_ROLES, ROLE_TONE } from '../roles';
import { Select } from '@/components/ui/Select';
import { AccountFormModal, DeleteAccountModal } from './AccountFormModal';
import { AccountDetailModal } from './AccountDetailModal';
import { DataPagination } from '@/components/data/DataPagination';
import { InitialsAvatar } from '@/components/data/InitialsAvatar';
import { Badge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/data/ConfirmModal';

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Mọi vai trò' },
  ...BACKEND_ROLES.map((r) => ({
    value: r,
    label: BACKEND_ROLE_LABEL[r],
    tone: ROLE_TONE[r],
  })),
];

/** A STUDIO login belongs to its studio: it is opened there and never picked here (BE refuses it). */
const ROLE_OPTIONS = ASSIGNABLE_ROLES.map((r) => ({
  value: r,
  label: BACKEND_ROLE_LABEL[r],
  tone: ROLE_TONE[r],
}));

const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Every account: the Admin creates staff accounts, edits, locks or deletes them here. */
export function AccountsPanel() {
  const can = useCan();
  const canManage = can(PERMISSION.USER_MANAGE);
  const myId = useAppStore((state) => state.user?.id);

  const [search, setSearch] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AccountPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AccountRow | 'new' | null>(null);
  const [viewing, setViewing] = useState<AccountRow | null>(null);
  const [deleting, setDeleting] = useState<AccountRow | null>(null);
  // A role or lock change takes effect at once (a lock signs the account out), so it is confirmed first.
  const [pending, setPending] = useState<{ account: AccountRow; dto: { role?: UserRole; isActive?: boolean }; done: string } | null>(null);

  const load = useCallback(async () => {
    const res = await adminService.listAccounts({ page, search, role: role || undefined });
    if (res.success) {
      setResult(res.data);
      setError(null);
    } else {
      setError(res.message ?? 'Không tải được danh sách tài khoản.');
    }
  }, [page, search, role]);

  useEffect(() => {
    // Typing in the search box waits a moment before asking the server.
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const update = async (account: AccountRow, dto: { role?: UserRole; isActive?: boolean }, done: string) => {
    setSavingId(account.id);
    const res = await adminService.updateAccount(account.id, dto);
    setSavingId(null);
    if (!res.success) {
      toast.error('Không lưu được thay đổi', res.message ?? 'Thử lại sau ít phút.');
      return;
    }
    setResult((prev) => prev && { ...prev, data: prev.data.map((a) => (a.id === account.id ? res.data : a)) });
    toast.success(done, `${account.fullName} · ${account.email}`);
  };

  const accounts = result?.data ?? [];
  const totalPages = result?.meta.totalPages ?? 1;

  return (
    <section className="bg-card rounded-2xl border border-border overflow-hidden shadow-xs">
      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border">
        <div>
          <h2 className="text-base font-bold text-foreground">Quản lý tài khoản</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {result ? `${result.meta.totalItems} tài khoản trong hệ thống` : 'Đang tải…'} · Đổi vai trò hoặc trạng thái có hiệu lực tức thì.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canManage && (
            <Button
              size="sm"
              onClick={() => setEditing('new')}
              className="shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground rounded-full font-semibold inline-flex items-center gap-1.5"
            >
              Tạo tài khoản
            </Button>
          )}
          <label className="relative">
            <span className="sr-only">Tìm theo tên hoặc email</span>
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên hoặc email…"
              className={`${fieldInputClass} pl-9 py-1.5 w-56 text-xs rounded-xl`}
            />
          </label>
          <Select
            aria-label="Lọc theo vai trò"
            value={role}
            onChange={(val) => {
              setRole(val as UserRole | '');
              setPage(1);
            }}
            options={ROLE_FILTER_OPTIONS}
            size="sm"
            className="w-44"
          />
        </div>
      </div>

      {error && <p className="p-5 text-xs text-destructive">{error}</p>}

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="text-left text-[11px] text-muted-foreground bg-muted/60 border-b border-border">
            <tr>
              <th scope="col" className="py-3 px-5 font-semibold">Tài khoản</th>
              <th scope="col" className="py-3 px-4 font-semibold">Vai trò</th>
              <th scope="col" className="py-3 px-4 font-semibold">Trạng thái</th>
              <th scope="col" className="py-3 px-4 font-semibold">Ngày tạo</th>
              <th scope="col" className="py-3 px-5 text-right font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {accounts.map((account) => {
              const isMe = account.id === myId;
              const locked = !canManage || isMe || savingId === account.id;
              return (
                <tr key={account.id} className={`hover:bg-muted transition-colors ${account.isActive ? '' : 'opacity-60'}`}>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <InitialsAvatar name={account.fullName} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {account.fullName} {isMe && <span className="ml-1 text-xs font-normal text-[#E50914]">(bạn)</span>}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{account.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {account.role === 'STUDIO' ? (
                      <span title="Tài khoản Hãng phim được mở và quản lý ở trang Hãng phim đối tác; chỉ đăng nhập Cổng hãng phim.">
                        <Badge tone={ROLE_TONE.STUDIO}>{BACKEND_ROLE_LABEL.STUDIO}</Badge>
                      </span>
                    ) : (
                      <Select
                        aria-label={`Vai trò của ${account.fullName}`}
                        value={account.role}
                        disabled={locked}
                        onChange={(newRole) =>
                          setPending({
                            account,
                            dto: 
{ role: newRole as UserRole },
                            done: `Đã đổi vai trò thành ${BACKEND_ROLE_LABEL[newRole as UserRole]}`,
                          })
                        }
                        options={ROLE_OPTIONS}
                        size="sm"
                        className="w-44"
                      />
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        account.isActive
                          ? 'bg-success/10 text-success'
                          : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      {account.isActive ? 'Đang hoạt động' : 'Đã khoá'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-muted-foreground">{dateFormat.format(new Date(account.createdAt))}</td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    {canManage && (
                      <Button size="sm" variant="ghost" aria-label={`Xem ${account.fullName}`} onClick={() => setViewing(account)} className="rounded-lg">
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    {canManage && (
                      <Button size="sm" variant="ghost" aria-label={`Sửa ${account.fullName}`} onClick={() => setEditing(account)} className="rounded-lg">
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    {canManage && !isMe && (
                      <Button size="sm" variant="ghost" aria-label={`Xoá ${account.fullName}`} onClick={() => setDeleting(account)} className="rounded-lg">
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    )}
                    {canManage && !isMe && (
                      <button
                        type="button"
                        disabled={savingId === account.id}
                        onClick={() =>
                          setPending({
                            account,
                            dto: { isActive: !account.isActive },
                            done: account.isActive ? 'Đã khoá tài khoản' : 'Đã mở khoá tài khoản',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border text-secondary-foreground hover:bg-muted transition cursor-pointer disabled:opacity-50"
                      >
                        {account.isActive ? <Lock className="w-3 h-3" aria-hidden="true" /> : <Unlock className="w-3 h-3" aria-hidden="true" />}
                        {account.isActive ? 'Khoá' : 'Mở khoá'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {result && accounts.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted-foreground">
                  Không có tài khoản nào khớp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <AccountFormModal
          account={editing === 'new' ? null : editing}
          isMe={editing !== 'new' && editing.id === myId}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      )}
      {pending && (
        <ConfirmModal
          open
          tone={pending.dto.isActive === false ? 'danger' : 'warning'}
          title={pending.dto.role ? 'Đổi vai trò tài khoản' : pending.dto.isActive ? 'Mở khoá tài khoản' : 'Khoá tài khoản'}
          description={`${pending.account.fullName} · ${pending.account.email}`}
          details={pending.dto.role ? [['Vai trò', `${BACKEND_ROLE_LABEL[pending.account.role]} → ${BACKEND_ROLE_LABEL[pending.dto.role]}`]] : undefined}
          consequence={
            pending.dto.role
              ? 'Quyền của tài khoản đổi theo vai trò mới ngay lập tức.'
              : pending.dto.isActive
                ? 'Tài khoản đăng nhập lại được.'
                : 'Tài khoản bị đăng xuất và không đăng nhập được cho tới khi mở khoá.'
          }
          confirmLabel={pending.dto.role ? 'Đổi vai trò' : pending.dto.isActive ? 'Mở khoá' : 'Khoá tài khoản'}
          busy={savingId === pending.account.id}
          onClose={() => setPending(null)}
          onConfirm={async () => {
            await update(pending.account, pending.dto, pending.done);
            setPending(null);
          }}
        />
      )}
      {deleting && <DeleteAccountModal account={deleting} onClose={() => setDeleting(null)} onDeleted={load} />}
      {viewing && <AccountDetailModal account={viewing} onClose={() => setViewing(null)} />}

      <DataPagination
        page={page}
        totalPages={totalPages}
        totalItems={result?.meta.totalItems}
        pageSize={result?.meta.itemsPerPage}
        unit="tài khoản"
        onChange={setPage}
        className="border-t px-5 pb-4"
      />
    </section>
  );
}