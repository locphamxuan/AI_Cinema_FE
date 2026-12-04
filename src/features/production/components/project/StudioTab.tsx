'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { studioService } from '@/services/studioService';
import { useResource } from '@/hooks/useResource';
import { DELIVERY_PROJECT, isIn } from '../../lib/capabilities';
import { Empty, Facts, Panel } from '@/components/data/ui';
import { ChangeStudioModal } from './HandoffModals';
import { useProject } from './ProjectContext';

/**
 * The studio of the project (BR-58, BR-59) and the studio change. Signing the contract opens the hand-off by itself;
 * the studio delivers each episode on Studio Web. 04/12/2026: the studio timeline of hand-offs left this tab.
 */
export function StudioTab() {
  const { project, caps } = useProject();
  const [changing, setChanging] = useState(false);
  const delivering = isIn(project.status, DELIVERY_PROJECT);
  // A studio can be changed only once the signed contract opened a hand-off.
  const handoffs = useResource(caps.contractManage && delivering ? `handoffs:${project.id}:${project.updatedAt}` : null, () =>
    studioService.listHandoffs(project.id),
  );

  return (
    <div className="max-w-2xl">
      <Panel title="Hãng phim của dự án">
        {project.studio ? (
          <Facts
            stacked
            items={[
              ['Hãng phim', project.studio.name],
              ['Email', project.studio.email],
              ['Liên hệ', project.studio.contactName ?? '-'],
              ['Điện thoại', project.studio.phone ?? '-'],
            ]}
          />
        ) : (
          <Empty>Chưa chọn Hãng phim.</Empty>
        )}
        <div className="mt-4 space-y-2">
          {caps.contractManage && delivering && (handoffs.data?.length ?? 0) > 0 && (
            <Button size="sm" variant="secondary" className="w-full" onClick={() => setChanging(true)}>
              Đổi Hãng phim
            </Button>
          )}
          {project.status === 'DRAFT' && (
            <p className="text-xs text-muted-foreground">Tự động giao việc cho Hãng phim khi hợp đồng có đủ chữ ký của Quản lý nội dung và Hãng phim (tab Hợp đồng).</p>
          )}
        </div>
      </Panel>

      {changing && <ChangeStudioModal onClose={() => setChanging(false)} />}
    </div>
  );
}
