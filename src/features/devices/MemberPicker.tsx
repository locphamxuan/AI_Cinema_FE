'use client';

import { useState } from 'react';
import { Empty, ErrorNote, Loading } from '@/components/data/ui';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { useDebounced } from '@/hooks/useDebounced';
import { useResource } from '@/hooks/useResource';
import { adminService } from '@/services/adminService';
import type { MemberDevices } from '@/types/devices';

type Member = MemberDevices['member'];

/** Enough matches to recognise the member; a longer list means typing more of the name or email. */
const MATCHES = 6;

/** Finds one member account by name or email and picks it. */
export function MemberPicker({ value, onChange }: { value: Member | null; onChange: (member: Member | null) => void }) {
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim());
  const found = useResource(value ? null : `device-member:${query}`, () =>
    adminService.listAccounts({ role: 'MEMBER', search: query, limit: MATCHES }),
  );

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 text-sm">
        <div className="min-w-0">
          <p className="truncate font-medium">{value.fullName}</p>
          <p className="truncate text-xs text-muted-foreground">{value.email}</p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
          Đổi
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <FormField label="Thành viên" required>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hoặc email"
          className={fieldInputClass}
        />
      </FormField>
      {found.error && <ErrorNote message={found.error} onRetry={found.reload} />}
      {found.loading && !found.data && <Loading label="Đang tìm thành viên…" />}
      {found.data?.data.length === 0 && <Empty>Không có thành viên nào khớp.</Empty>}
      {!!found.data?.data.length && (
        <ul aria-label="Thành viên khớp" className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {found.data.data.map(({ id, fullName, email }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => onChange({ id, fullName, email })}
                className="block w-full cursor-pointer px-3 py-2 text-left hover:bg-accent/50"
              >
                <span className="block truncate text-sm font-medium">{fullName}</span>
                <span className="block truncate text-xs text-muted-foreground">{email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
