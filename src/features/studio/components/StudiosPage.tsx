'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCan } from '@/hooks/useCan';
import { PERMISSION } from '@/lib/permissions';
import { studioService } from '@/services/studioService';
import type { Studio } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { Pager, pageOf } from '@/components/data/Pager';
import { CARD, Empty, ErrorNote, Loading } from '@/components/data/ui';
import { StudioAccountsModal } from './StudioAccountsModal';
import { missingLegalFields, StudioLegalProfileModal } from './StudioLegalProfileModal';
import { StudioModal } from './StudioModal';

const PAGE_SIZE = 15;

/**
 * Catalog of partner studios (BR-59): add, edit and remove the studios a project can be ordered from;
 * the Admin also opens each studio's STUDIO login accounts for Studio Web.
 */
export function StudiosPage() {
  const pathname = usePathname();
  const isManager = Boolean(pathname?.startsWith('/manager'));
  const can = useCan();
  const manage = !isManager && can(PERMISSION.STUDIO_MANAGE);
  const manageAccounts = !isManager && can(PERMISSION.USER_MANAGE);
  const [accountsOf, setAccountsOf] = useState<Studio | null>(null);
  const [profileOf, setProfileOf] = useState<Studio | null>(null);
  const studios = useResource('studios:all', () => studioService.list());
  const [editing, setEditing] = useState<Studio | 'new' | null>(null);
  const [removing, setRemoving] = useState<Studio | null>(null);
  const [page, setPage] = useState(1);
  const { busy, run } = useAction({ onStale: studios.reload });
  const { rows, totalPages } = pageOf(studios.data ?? [], page, PAGE_SIZE);
  // After the last studio of the last page goes, step back to the page that still exists.
  if (studios.data && page > totalPages) setPage(totalPages);

  const remove = async (studio: Studio) => {
    if (await run(() => studioService.remove(studio.id), 'Đã xoá Hãng phim')) {
      setRemoving(null);
      await studios.reload();
    }
  };

  return (
    <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">Hãng phim đối tác</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Hãng phim là đối tác bên thứ ba, đăng nhập Cổng hãng phim bằng tài khoản Quản trị viên cấp để ký hợp đồng và nộp phim. Mỗi dự án đặt hàng một
            Hãng phim đang hoạt động.
          </p>
        </div>
        {manage && (
          <Button onClick={() => setEditing('new')}>
            Thêm Hãng phim
          </Button>
        )}
      </div>

      {studios.error && <ErrorNote message={studios.error} onRetry={studios.reload} />}
      {studios.loading && !studios.data && <Loading />}

      {studios.data && (
        <div className={`${CARD} overflow-hidden`}>
          {studios.data.length === 0 ? (
            <Empty>Chưa có Hãng phim nào trong danh mục.</Empty>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-muted/60 text-muted-foreground text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Hãng phim</th>
                  <th className="px-4 py-2.5 font-medium hidden md:table-cell">Liên hệ</th>
                  <th className="px-4 py-2.5 font-medium hidden sm:table-cell text-right">Dự án</th>
                  <th className="px-4 py-2.5 w-52" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((studio) => {
                  const used = (studio._count?.projects ?? 0) + (studio._count?.handoffs ?? 0) > 0;
                  return (
                    <tr key={studio.id}>
                      <td className="px-4 py-3">
                        <p className="flex items-center gap-1.5 font-semibold text-foreground">
                          {studio.name}
                        </p>
                        <p className="text-muted-foreground">{studio.email}</p>
                        {studio.note && <p className="text-muted-foreground">{studio.note}</p>}
                        {missingLegalFields(studio).length > 0 && (
                          <p className="text-warning">Hồ sơ pháp lý chưa đủ, Hãng phim chưa ký được hợp đồng</p>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">
                        {studio.contactName ?? '-'}
                        {studio.phone && <p className="text-muted-foreground">{studio.phone}</p>}
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell text-right text-muted-foreground">{studio._count?.projects ?? 0}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button size="sm" variant="ghost" onClick={() => setProfileOf(studio)} aria-label={`Hồ sơ pháp lý của ${studio.name}`}>
                          Hồ sơ
                        </Button>
                        {manageAccounts && (
                          <Button size="sm" variant="ghost" onClick={() => setAccountsOf(studio)} aria-label={`Tài khoản của ${studio.name}`}>
                            Tài khoản
                          </Button>
                        )}
                        {manage && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => setEditing(studio)} aria-label={`Sửa ${studio.name}`}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            {!used && (
                              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRemoving(studio)} aria-label={`Xoá ${studio.name}`}>
                                <Trash2 className="w-3.5 h-3.5 text-destructive" />
                              </Button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
      <Pager page={page} totalPages={totalPages} onChange={setPage} />

      <ConfirmModal
        open={!!removing}
        title="Xoá Hãng phim"
        description={`Xoá ${removing?.name ?? ''} khỏi danh mục. Chỉ xoá được Hãng phim chưa từng nhận dự án; không hoàn tác được.`}
        confirmLabel="Xoá Hãng phim"
        danger
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && void remove(removing)}
      />

      {profileOf && <StudioLegalProfileModal studio={profileOf} onClose={() => setProfileOf(null)} />}
      {accountsOf && <StudioAccountsModal studio={accountsOf} onClose={() => setAccountsOf(null)} />}
      {editing && <StudioModal studio={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={studios.reload} />}
    </main>
  );
}
